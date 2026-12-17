"""
Configuration and constants for the Data Foundation pipeline.
"""
from dataclasses import dataclass
from typing import Dict, List, Tuple


@dataclass(frozen=True)
class BoundingBox:
    """Geographic bounding box for coordinate validation."""
    min_latitude: float
    max_latitude: float
    min_longitude: float
    max_longitude: float

    def contains(self, lat: float, lon: float) -> bool:
        return (
            self.min_latitude <= lat <= self.max_latitude
            and self.min_longitude <= lon <= self.max_longitude
        )


# NYC Geographic boundary box (includes all 5 boroughs with small buffer)
NYC_BOUNDING_BOX = BoundingBox(
    min_latitude=40.45,
    max_latitude=40.95,
    min_longitude=-74.30,
    max_longitude=-73.65,
)

# Raw schema requirements
REQUIRED_RAW_COLUMNS: List[str] = [
    "complaint_type",
    "descriptor",
    "latitude",
    "longitude",
    "created_date",
    "borough",
    "status",
]

# Timezone definitions
# NYC Open Data Socrata API serves Eastern Time (America/New_York)
SOURCE_TIMEZONE = "America/New_York"
TARGET_TIMEZONE = "UTC"

# Burst duplicate detection threshold (seconds)
# Reports at identical coordinate (to 5 decimal places) with identical complaint type within this window
BURST_DUPLICATE_WINDOW_SECONDS = 3600  # 1 hour

# Valid boroughs for NYC
VALID_BOROUGHS = {
    "BRONX",
    "BROOKLYN",
    "MANHATTAN",
    "QUEENS",
    "STATEN ISLAND",
}
