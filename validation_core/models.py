"""Shared dataclasses used across aggregate/rowlevel/runner modules."""
from __future__ import annotations
from typing import Optional

from dataclasses import dataclass, field

from .categories import META_COLUMNS


@dataclass
class TableSpec:
    """One row of `config_tables` — a source/target table pair to validate."""

    source_table: str
    target_table: str
    key_columns: list[str] = field(default_factory=lambda: ["id"])
    chunk_column: Optional[str] = None  # default: key_columns[0]
    date_column: Optional[str] = None  # for aggregate period breakdown
    exclude_columns: list[str] = field(default_factory=list)
    mode_override: Optional[str] = None  # aggregate | rowlevel_missing | rowlevel_full | tiered
    start_date: Optional[str] = None
    end_date: Optional[str] = None
    enabled: bool = True
    note: str = ""

    def effective_chunk_column(self) -> str:
        return self.chunk_column or self.key_columns[0]


@dataclass
class RunSettings:
    """Tunable defaults — see docs/validation-platform/03-arsitektur.md §6."""

    mode: str = "tiered"
    meta_columns: frozenset = field(default_factory=lambda: META_COLUMNS)
    id_chunk_size: int = 2_000_000
    # Density-aware cap for row-level chunking: id_chunk_size slices by id
    # RANGE, which silently degrades to "the whole table in one chunk" on
    # composite-key tables whose chunk-column range is small but dense
    # (real incident: datamart_logger_monitoring, id range 0-22827 x many
    # rows per id x 105 columns = a single ~2h fetch that eventually broke
    # the HTTP stream). The chunk id-range is shrunk so one chunk carries
    # roughly this many ROWS instead. Never grows chunks beyond
    # id_chunk_size; only shrinks.
    rowlevel_target_chunk_rows: int = 500_000
    full_mode_row_threshold: int = 5_000_000
    stat_ref_date: str = "2010-01-15"
    table_concurrency: int = 4
    skip_period_breakdown: bool = False
    fuzzy_threshold: float = 1.0
    # Row-level numeric value-diff tolerance (math.isclose-style: two values
    # are treated as equal when |a-b| <= max(rel_tol*max(|a|,|b|), abs_tol)).
    # Absorbs cross-engine float serialization noise (e.g. a DECIMAL/DOUBLE
    # column read back as 482.437346437 from one driver and
    # 482.43734643734643 from another) without hiding genuine differences.
    # Applies to any numeric column pair regardless of which two engines are
    # being compared — see rowlevel/comparator.py::column_diff_mask. Does NOT
    # apply to integer-typed columns (compared exactly — see that function's
    # docstring for why).
    numeric_rel_tolerance: float = 1e-6
    numeric_abs_tolerance: float = 1e-9
    # Row-level array/JSON value-diff comparison. Array columns (ClickHouse
    # Array(...), MySQL/Postgres JSON) are compared by canonical CONTENT, not
    # by the driver's repr — element type is normalized (1, 1.0, "1" and
    # np.int64(1) are one value) and, with this flag on, element ORDER is
    # ignored, so [1,2,3] and [2,1,3] are equal (a multiset compare —
    # duplicates and length still count). Set to False for columns where the
    # array position carries meaning (e.g. an ordered path/sequence) and a
    # reordering is a genuine difference.
    array_order_insensitive: bool = True
    retry_max: int = 3
    retry_backoff_seconds: int = 20
    heartbeat_seconds: int = 30
    rowlevel_sample_cap: int = 10_000
    # Number of columns to aggregate per query in Report 2 & 3.
    # Too large (e.g. 20) causes MySQL "Lost connection" (2013) on big tables
    # due to memory/timeout from doing too many COUNT(DISTINCT)s at once.
    # 5 columns = ~10-15 expressions, much safer over VPN / small instances.
    aggregate_column_batch_size: int = 5
    # Cap on COUNT(DISTINCT ...) expressions per query in Reports 2 & 3.
    # The real driver of MySQL "Lost connection" (2013) on these reports is
    # NOT the column count but the COUNT(DISTINCT) count: each one forces a
    # full per-column sort/scan of the whole table, and a handful in a single
    # query over a slow/VPN link runs long enough to drop the connection
    # mid-stream (real incident: a 5-column batch on
    # training_smile5.ws_stock_opnames still failed because all 5 columns
    # carried a COUNT(DISTINCT) uniqueness metric). Cheap metrics
    # (completeness, SUM/MIN/MAX) still batch up to aggregate_column_batch_size
    # worth of expressions; only the heavy DISTINCTs are throttled by this.
    # 1 = one COUNT(DISTINCT) per query (safest; each is a single-column
    # scan). Raise it for small/local tables to cut round-trips.
    aggregate_distinct_batch_size: int = 1


VALID_MODES = ("aggregate", "rowlevel_missing", "rowlevel_full", "tiered")
