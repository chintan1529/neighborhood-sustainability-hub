# Dataset Provenance & Integrity Statement

## 1. Source Identification

- **Primary Dataset**: NYC 311 Service Requests from 2020 to Present
- **Publisher**: City of New York (Department of Information Technology and Telecommunications / Department of Sanitation)
- **Portal**: [NYC Open Data](https://data.cityofnewyork.us/Social-Services/311-Service-Requests-from-2020-to-Present/erm2-nwe9)
- **API Endpoint**: `https://data.cityofnewyork.us/resource/erm2-nwe9.json`
- **Query Filter**: `complaint_type in ('Dirty Condition', 'Illegal Dumping', 'Sanitation Condition', 'Overflowing Litter Baskets') AND latitude IS NOT NULL`
- **License**: Public Domain ([NYC Open Data Terms of Use](https://www.nyc.gov/home/terms-of-use.page))

## 2. Integrity & Cryptographic Provenance

- **Raw Source File**: `D:\NHS\research\data\nyc311\nyc311_raw.json`
- **Raw File Size**: `2,632,555 bytes`
- **Raw SHA-256 Hash**: `991d3689419f7122f37d1681119139e851e76cd0fc384722858891bfbd3fc12c`
- **Raw Records Extracted**: `10,000`
- **Cleaned Records Produced**: `10,000`
- **Immutability Guarantee**: The raw source file `nyc311_raw.json` remains strictly untouched. Preprocessing outputs are written to dedicated `cleaned/` artifacts.

## 3. Scientific Disclaimers & Geographic Domain Boundaries

> [!IMPORTANT]
> **Geographic Domain Boundary Disclaimer:**
> This dataset strictly reflects municipal service requests in New York City, USA, across the five boroughs (Brooklyn, Queens, Bronx, Manhattan, Staten Island).
> It **is NOT representative of Chennai, Bangalore, or any Indian municipal jurisdiction**.
> Operating assumptions, waste collection infrastructure, civic reporting habits, and physical waste compositions differ fundamentally across geographies.
> This dataset serves exclusively as a **methodological benchmark** for comparing spatial aggregation algorithms (Grid vs. DBSCAN vs. KDE) and temporal prioritization models (Frequency vs. Recency+Frequency) on real-world event arrival processes.

## 4. Reporting Bias Disclaimer

- 311 complaints reflect citizen reporting propensity and civic trust rather than objective ground-truth waste tonnage.
- Wealthier and commercially denser neighborhoods frequently generate disproportionate complaint volumes per capita.
- Models evaluated on this data benchmark the system's ability to prioritize incoming citizen complaints, not absolute environmental pollution.