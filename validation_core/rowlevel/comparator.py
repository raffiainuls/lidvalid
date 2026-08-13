"""Pure comparison functions for one id-range chunk.

Ported from `validation_database/running_validation.py`
(`compare_chunk_multi`, `_column_diff_mask`, `_composite_key`,
`detect_value_columns`, `build_minmax_query`, `build_range_query_multi`).
The chunked-by-id legacy path is the only one ported — the single-column
legacy fetch-everything path (`validate_data_integer/string/date`,
`compare_chunk`, `build_range_query`) was dead weight for tables over a few
hundred thousand rows and is dropped (see
docs/validation-platform/01-analisa-existing.md §7).
"""
from __future__ import annotations
from typing import Optional

import datetime as _dt
import json
import math
from decimal import Decimal

import numpy as np
import pandas as pd
from pandas.api.types import is_numeric_dtype, is_datetime64_any_dtype, is_integer_dtype

from ..categories import META_COLUMNS
from ..connectors.base import Connector, Dialect

# Defaults mirror RunSettings.numeric_rel_tolerance / numeric_abs_tolerance /
# array_order_insensitive — duplicated here as literal defaults so
# column_diff_mask stays usable standalone (e.g. from tests) without needing a
# RunSettings instance.
DEFAULT_REL_TOL = 1e-6
DEFAULT_ABS_TOL = 1e-9
DEFAULT_ARRAY_ORDER_INSENSITIVE = True

# Container types a driver can hand back for one cell: ClickHouse Array(...)
# arrives as a Python list (or numpy array via pandas), MySQL/Postgres JSON
# columns arrive as list/dict once decoded, some drivers hand back tuples.
_ARRAY_TYPES = (list, tuple, set, frozenset, np.ndarray)

# Canonical-value tags (see _canon). Ordering of a tag against another tag is
# arbitrary but STABLE, which is all the order-insensitive sort needs.
_NULL_CANON = ("z", "")


def composite_key(df: pd.DataFrame, key_columns: list[str]) -> pd.Series:
    """Build a single string key from one or more key columns (joined by '_')."""
    if len(key_columns) == 1:
        return df[key_columns[0]].astype(str)
    return df[list(key_columns)].agg(lambda row: "_".join(str(x) for x in row), axis=1)


def to_plain(v):
    """numpy scalars/containers -> plain Python, recursively.

    Purely cosmetic, but it matters: under numpy>=2 the repr of a numpy
    scalar carries its type, so an array cell str()s as
    `[np.int64(1), np.int64(2), np.int64(3)]` in the Value Diffs table
    (findings are persisted via `str(value)`). Plain Python gives `[1, 2, 3]`.
    """
    if isinstance(v, np.generic):
        return v.item()
    if isinstance(v, (np.ndarray, list, tuple, set, frozenset)):
        return [to_plain(x) for x in v]
    if isinstance(v, dict):
        return {str(k): to_plain(x) for k, x in v.items()}
    return v


def _parse_json_container(s: str):
    """A JSON array/object encoded as a string -> the decoded container, else
    None. Covers the common cross-engine shape where the same logical array is
    a native Array(...) on one engine and a JSON/TEXT column on the other."""
    if not (s[:1] in ("[", "{") and s[-1:] in ("]", "}")):
        return None
    try:
        parsed = json.loads(s)
    except (ValueError, TypeError):
        return None
    return parsed if isinstance(parsed, (list, dict)) else None


def _canon(v, order_insensitive: bool):
    """One cell -> a (tag, value) tree that compares equal across engines
    whenever the two cells mean the same thing.

    Normalizes away the three ways two engines disagree about "the same"
    array without the DATA differing:
      * element TYPE — ClickHouse `Array(Int64)` [1,2,3] vs a JSON/String
        column ["1","2","3"]: numeric-looking values collapse to one numeric
        tag, so np.int64(1), 1, 1.0 and "1" are one value.
      * element ORDER — a GROUP BY/arrayJoin on either side can emit the same
        set in a different order ([1,2,3] vs [2,1,3]); when
        `order_insensitive` the elements are sorted first, so only membership
        counts (a multiset compare: duplicates still matter).
      * ENCODING — a real list on one side vs its JSON text on the other.

    Nested arrays/objects recurse, so Array(Array(T)) and JSON objects
    normalize the same way.
    """
    if isinstance(v, np.generic):
        v = v.item()
    if v is None or v is pd.NaT or v is pd.NA:
        return _NULL_CANON
    if isinstance(v, _ARRAY_TYPES):
        items = [_canon(x, order_insensitive) for x in v]
        if order_insensitive:
            items.sort(key=_canon_sort_key)
        return ("a", tuple(items))
    if isinstance(v, dict):
        items = sorted(
            ((str(k), _canon(x, order_insensitive)) for k, x in v.items()),
            key=lambda kv: kv[0],
        )
        return ("m", tuple(items))
    # bool before int: `isinstance(True, int)` is True, and a driver returning
    # Bool where the other returns UInt8 1/0 is the same value.
    if isinstance(v, bool):
        return ("n", 1 if v else 0)
    if isinstance(v, int):
        return ("n", v)
    if isinstance(v, (float, Decimal)):
        return _numeric_canon(float(v))
    if isinstance(v, (_dt.datetime, _dt.date, _dt.time)):
        return ("s", v.isoformat())
    if isinstance(v, bytes):
        v = v.decode("utf-8", "replace")
    if isinstance(v, str):
        s = v.strip()
        parsed = _parse_json_container(s)
        if parsed is not None:
            return _canon(parsed, order_insensitive)
        # int() before float(): a BIGINT id past 2**53 ("9007199254740993")
        # would lose its last digits through float, silently matching a
        # DIFFERENT id.
        try:
            return ("n", int(s))
        except ValueError:
            pass
        try:
            return _numeric_canon(float(s))
        except ValueError:
            return ("s", v)
    return ("s", str(v))


def _numeric_canon(f: float):
    """A float -> its canonical numeric form: NULL for NaN, an exact `int` when
    integral (so 3, 3.0 and "3" are one value AND big ids stay exact), else the
    float."""
    if math.isnan(f):
        return _NULL_CANON
    if f.is_integer() and not math.isinf(f):
        return ("n", int(f))
    return ("n", f)


def _canon_sort_key(c):
    """Sort key for canonical values. The tag comes first, so the second
    element is only ever compared within one tag (Python stops at the first
    differing tuple element) — never str against a number. Numbers may be int
    or float, which compare numerically and exactly in Python."""
    tag, val = c
    return (tag, val if tag == "n" else str(val))


def _canon_eq(x, y, rel_tol: float, abs_tol: float) -> bool:
    if x[0] != y[0]:
        return False
    tag, xv, yv = x[0], x[1], y[1]
    if tag == "n":
        # Integral values compare EXACTLY, same reasoning as the integer-dtype
        # branch in column_diff_mask: a relative tolerance sized for float
        # noise would swallow an off-by-one on a large id (1e-6 * 10_000_000 =
        # 10). Tolerance only applies where it's needed — actual fractions.
        if isinstance(xv, int) and isinstance(yv, int):
            return xv == yv
        if math.isinf(xv) or math.isinf(yv):
            return xv == yv
        try:
            return abs(xv - yv) <= max(rel_tol * max(abs(xv), abs(yv)), abs_tol)
        except OverflowError:  # a JSON bignum against a float
            return False
    if tag == "a":
        return len(xv) == len(yv) and all(
            _canon_eq(p, q, rel_tol, abs_tol) for p, q in zip(xv, yv)
        )
    if tag == "m":
        return len(xv) == len(yv) and all(
            kx == ky and _canon_eq(vx, vy, rel_tol, abs_tol)
            for (kx, vx), (ky, vy) in zip(xv, yv)
        )
    return xv == yv


def _is_null(v) -> bool:
    return (
        v is None or v is pd.NaT or v is pd.NA
        or (isinstance(v, float) and math.isnan(v))
    )


def _holds_array_values(s: pd.Series, probe: int = 50) -> bool:
    """Does this object-dtype Series carry array-ish cells?

    Probes at most `probe` NON-NULL cells rather than sweeping the column: a
    column's type comes from the engine's schema, so if it's an
    `Array(...)`/JSON column, its first non-null cell already says so — and a
    full sweep costs ~100ms per 500k rows PER COLUMN, which on a 100-column
    table is real time added to every chunk. Nulls are skipped rather than
    counted, so an array column whose first rows are all NULL is still
    detected. A ragged TEXT column that only turns JSON-shaped deep into the
    chunk falls back to the string compare, exactly as it does today."""
    if s.dtype != object:
        return False
    seen = 0
    for v in s.to_numpy():
        if _is_null(v):
            continue
        if isinstance(v, (dict, *_ARRAY_TYPES)):
            return True
        if isinstance(v, str) and v[:1] in ("[", "{") and _parse_json_container(v.strip()) is not None:
            return True
        seen += 1
        if seen >= probe:
            return False
    return False


def array_diff_mask(
    a: pd.Series, b: pd.Series,
    order_insensitive: bool = DEFAULT_ARRAY_ORDER_INSENSITIVE,
    rel_tol: float = DEFAULT_REL_TOL, abs_tol: float = DEFAULT_ABS_TOL,
) -> pd.Series:
    """'values differ' mask for a column holding arrays / JSON containers,
    comparing canonical forms (see _canon) instead of raw reprs."""
    out = []
    for x, y in zip(a.to_numpy(), b.to_numpy()):
        # Fast path for the common case (the two sides already match
        # exactly): raw equality implies canonical equality, and canonicalizing
        # every cell of a 500k-row chunk is ~4us each. numpy arrays are
        # excluded — `==` on them is elementwise, not a bool.
        if type(x) is type(y) and not isinstance(x, np.ndarray):
            try:
                if bool(x == y):
                    out.append(False)
                    continue
            except (ValueError, TypeError):
                pass
        cx = _canon(x, order_insensitive)
        cy = _canon(y, order_insensitive)
        if cx == _NULL_CANON and cy == _NULL_CANON:
            out.append(False)
        else:
            out.append(not _canon_eq(cx, cy, rel_tol, abs_tol))
    return pd.Series(out, index=a.index, dtype=bool)


def column_diff_mask(
    a: pd.Series, b: pd.Series, threshold: float,
    rel_tol: float = DEFAULT_REL_TOL, abs_tol: float = DEFAULT_ABS_TOL,
    array_order_insensitive: bool = DEFAULT_ARRAY_ORDER_INSENSITIVE,
) -> pd.Series:
    """Type-aware 'values differ' mask for two aligned Series, treating
    (NaN, NaN) / (None, None) as equal. Numeric vs numeric -> tolerant numeric
    compare; datetime -> datetime compare; otherwise string compare.

    `threshold` is accepted for interface symmetry with the legacy fuzzy-match
    path but unused here — exact string compare after alignment, matching
    compare_chunk_multi's behavior in the original (fuzzy matching was only
    ever wired into the abandoned single-column legacy path).

    Numeric tolerance (`rel_tol`/`abs_tol`, `math.isclose`-style: equal when
    `|a-b| <= max(rel_tol * max(|a|,|b|), abs_tol)`) exists because row-level
    comparison fetches raw values straight from each engine's driver, and two
    engines can serialize the *same* underlying float with different
    precision (e.g. a DECIMAL/DOUBLE column read back as `482.437346437` from
    one driver and `482.43734643734643` from another) — without tolerance
    every row of a wide float column shows up as a "diff", drowning out real
    ones. This is engine-agnostic: it applies to any two Series regardless of
    which connectors fetched them (MySQL vs ClickHouse, ClickHouse vs
    ClickHouse mart-to-mart, etc).

    Genuine integer columns (`int64`/`uint64` dtype with no NULLs — pandas
    can't represent NaN in an integer dtype, so a NULL-free integer Series
    really is a column of exact counts/ids/quantities, not a floating
    measurement) are compared EXACTLY, no tolerance — otherwise a real
    off-by-one on a large id/count could be swallowed by a relative
    tolerance calibrated for float noise.

    Array/JSON columns (ClickHouse Array(...), MySQL/Postgres JSON) get their
    own canonical compare instead of falling through to the string path — see
    array_diff_mask. Without it every such column str()s its raw driver repr,
    so `[1, 2, 3]` vs `[2, 1, 3]` (same set, different order) and
    `np.int64(1)` vs `"1"` (same value, different element type) both showed up
    as value diffs on EVERY row, flooding the report with noise.
    """
    if _holds_array_values(a) or _holds_array_values(b):
        return array_diff_mask(a, b, array_order_insensitive, rel_tol, abs_tol)
    if is_numeric_dtype(a) and is_numeric_dtype(b):
        an, bn = pd.to_numeric(a, errors="coerce"), pd.to_numeric(b, errors="coerce")
        both_present = ~(an.isna() & bn.isna())

        if is_integer_dtype(an) and is_integer_dtype(bn):
            return (an != bn) & both_present

        max_abs = np.fmax(an.abs().to_numpy(), bn.abs().to_numpy())
        tol = np.maximum(max_abs * rel_tol, abs_tol)
        diff = (an - bn).abs().to_numpy()
        with np.errstate(invalid="ignore"):
            is_close = diff <= tol
        return pd.Series(~is_close, index=a.index) & both_present
    if is_datetime64_any_dtype(a) or is_datetime64_any_dtype(b):
        an, bn = pd.to_datetime(a, errors="coerce"), pd.to_datetime(b, errors="coerce")
        return (an != bn) & ~(an.isna() & bn.isna())
    an, bn = a.astype("string"), b.astype("string")
    return (an != bn) & ~(an.isna() & bn.isna())


def detect_value_columns(
    source: Connector,
    source_table_ref: str,
    target: Connector,
    target_table_ref: str,
    key_columns: list[str],
    exclude_columns: Optional[list[str]] = None,
) -> list[str]:
    """Columns present in BOTH tables, excluding key column(s) and pipeline
    meta columns. Order follows the source table."""
    src_cols = list(source.query_df(f"SELECT * FROM {source_table_ref} LIMIT 1").columns)
    tgt_cols = set(target.query_df(f"SELECT * FROM {target_table_ref} LIMIT 1").columns)
    excludes = set(META_COLUMNS) | set(key_columns) | set(exclude_columns or [])
    return [c for c in src_cols if c in tgt_cols and c not in excludes]


def build_minmax_query(dialect: Dialect, chunk_column: str, table_ref: str) -> str:
    """MIN/MAX of the numeric chunk column + total row count, used to derive
    chunk boundaries. The count feeds density-aware chunk sizing (see
    RowLevelValidator.run): id-RANGE chunking alone collapses to one giant
    chunk on composite-key tables where the id range is tiny but each id
    has many rows."""
    c = dialect.quote_ident(chunk_column)
    return f"SELECT MIN({c}) AS lo, MAX({c}) AS hi, COUNT(*) AS n FROM {table_ref}"


def build_range_query_multi(
    dialect: Dialect,
    key_columns: list[str],
    value_columns: list[str],
    table_ref: str,
    chunk_column: str,
    lo: Optional[int],
    hi: Optional[int],
    date_col_ceilings: Optional[dict[str, tuple[str, Optional[str]]]] = None,
) -> str:
    """Fetch key + value columns for one id range. `lo is None` -> full-table
    scan (used when there's no numeric column to chunk on).

    `date_col_ceilings` (optional): {column_name: (category, ceiling_bound)}
    for whichever key/value columns are date/timestamp-typed on at least one
    side -- see RowLevelValidator.run(). Those columns are wrapped in the
    SAME date_floor_1970/date_ceiling clamp the aggregate validator already
    applies to MIN/MAX/stat columns, so a value ClickHouse silently
    truncated at ingest (or its own storage ceiling, e.g. DateTime64's
    2299-12-31) is clamped identically on BOTH sides before either one is
    fetched -- never reaching pandas as a raw out-of-range value that would
    otherwise crash the whole query (pandas' datetime64[ns] ceiling is
    ~2262-04-11, well under ClickHouse's), and never producing a false diff
    from an unclamped genuinely-later value on the other engine either.
    """
    date_col_ceilings = date_col_ceilings or {}
    cols = list(key_columns) + list(value_columns)
    parts = []
    for c in cols:
        ident = dialect.quote_ident(c)
        if c in date_col_ceilings:
            cat, bound = date_col_ceilings[c]
            expr = dialect.date_ceiling(dialect.date_floor_1970(ident, cat), cat, bound)
            parts.append(f"{expr} AS {ident}")
        else:
            parts.append(ident)
    sel = ", ".join(parts)
    if lo is None:
        return f"SELECT {sel} FROM {table_ref}"
    c = dialect.quote_ident(chunk_column)
    return f"SELECT {sel} FROM {table_ref} WHERE {c} BETWEEN {lo} AND {hi}"


def compare_chunk_multi(
    first_df: pd.DataFrame,
    second_df: pd.DataFrame,
    key_columns: list[str],
    value_columns: list[str],
    mode: str,
    threshold: float,
    rel_tol: float = DEFAULT_REL_TOL,
    abs_tol: float = DEFAULT_ABS_TOL,
    array_order_insensitive: bool = DEFAULT_ARRAY_ORDER_INSENSITIVE,
) -> tuple[list[str], list[str], list[dict]]:
    """Compare one chunk. first_df = source rows, second_df = target rows.

    mode='missing' -> only missing-key detection (value_columns may be empty).
    mode='full'    -> missing-key detection + per-column value differences.

    Returns (missing_in_source, missing_in_target, differing_records):
      missing_in_source: keys the TARGET has that the SOURCE doesn't.
      missing_in_target: keys the SOURCE has that the TARGET doesn't.
      differing_records: long-format dicts {key, column, source_value, target_value}.
    """
    expected_cols = list(key_columns) + list(value_columns)

    def _normalize(df):
        if df.shape[1] != len(expected_cols):
            return pd.DataFrame(columns=expected_cols)
        df = df.copy()
        df.columns = expected_cols
        return df

    first_df = _normalize(first_df)
    second_df = _normalize(second_df)
    first_df["__key"] = composite_key(first_df, key_columns)
    second_df["__key"] = composite_key(second_df, key_columns)

    s1 = set(first_df["__key"])
    s2 = set(second_df["__key"])
    missing_in_target = list(s1 - s2)  # source has, target doesn't
    missing_in_source = list(s2 - s1)  # target has, source doesn't

    if mode == "missing" or not value_columns:
        return missing_in_source, missing_in_target, []

    f = first_df.drop_duplicates("__key", keep="last")
    s = second_df.drop_duplicates("__key", keep="last")
    merged = pd.merge(
        f[["__key"] + list(value_columns)],
        s[["__key"] + list(value_columns)],
        on="__key", how="inner", suffixes=("__s", "__t"),
    )
    if merged.empty:
        return missing_in_source, missing_in_target, []

    records = []
    for col in value_columns:
        a, b = merged[f"{col}__s"], merged[f"{col}__t"]
        mask = column_diff_mask(a, b, threshold, rel_tol, abs_tol, array_order_insensitive)
        if mask.any():
            sub = merged.loc[mask, ["__key", f"{col}__s", f"{col}__t"]]
            part = pd.DataFrame({
                "key": sub["__key"].values,
                "column": col,
                "source_value": [to_plain(v) for v in sub[f"{col}__s"].to_numpy()],
                "target_value": [to_plain(v) for v in sub[f"{col}__t"].to_numpy()],
            })
            records.extend(part.to_dict("records"))
    return missing_in_source, missing_in_target, records
