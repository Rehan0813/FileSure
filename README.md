# CIN & LLPIN Format Checker

A zero-dependency, client-side format validator and decoder for Indian **Corporate Identification Numbers (CIN)** and **Limited Liability Partnership Identification Numbers (LLPIN)**.

- **Privacy:** All parsing and validation runs locally in your browser. Pasted data never leaves your device.
- **Scope:** *Valid means the format is correct. It does not confirm the entity exists.* This tool does not query MCA21 live records and is not an official FileSure or Ministry of Corporate Affairs (MCA) page.

---

## How to Run

### Run the Web App Locally
Because the app uses standard ES modules (`<script type="module">`), serve the directory over HTTP (any static server works):

```bash
# Using Python
python -m http.server 8080

# Or Node
npx serve .
```

Then open `http://localhost:8080` in a browser. No build step or package installation is required.

### Run the Unit Tests
Requires Node.js (v18+):

```bash
node --test
```

---

## Validation Rules

### CIN (21 characters)
| Positions | Segment | Rule |
|---|---|---|
| 1 | Listing status | `L` (Listed) or `U` (Unlisted) |
| 2–6 | Industry code | 5 numeric digits (`0–9`, NIC code) |
| 7–8 | State / RoC code | 2 uppercase letters in the verified state/RoC table |
| 9–12 | Incorporation year | 4 numeric digits between `1850` and the current calendar year |
| 13–15 | Company type | 3 uppercase letters in the verified company-type table |
| 16–21 | Registration number | 6 numeric digits (`0–9`), excluding `000000` |

### LLPIN (8 characters: `AAA-1234`)
- 3 uppercase letters (`A–Z`), followed by a hyphen (`-`), followed by 4 digits (`0–9`).
- **Project assumption (not an official MCA rule):** `AAA-0000` (all-zero serial `0000`) is treated as invalid because sequential MCA LLPIN allotments begin at `-0001`.
- An LLPIN does not encode listing status, state, or year of incorporation; those fields display `"Not encoded in an LLPIN"`.

### Input & Output Behaviour
- Leading/trailing whitespace is trimmed; blank lines are ignored while preserving original 1-based line numbers.
- Lowercase input is accepted and normalized to uppercase for display.
- Internal spaces, commas, missing hyphens, and `O`-for-`0` substitutions are **not** silently fixed; every problem is reported with its position and a suggested fix where unambiguous.
- Duplicate normalized identifiers are flagged with the first line on which they appeared.
- Unusual but syntactically valid combinations (such as a Listed `OPC`, `NPL`, `PLN`, or private company type) emit a non-blocking **Warning**.
- CSV exports neutralize spreadsheet formula injection by prefixing cells beginning (after optional whitespace) with `=`, `+`, `-`, `@`, `\t`, or `\r` with `'`.

---

## Sources, Provenance, and Disagreements

**Important caveat on sources:** Neither `mca.gov.in` nor the Gazette/PIB notifications below publish a single official machine-readable table of all 2-letter CIN state codes and 3-letter company type codes in publicly indexed pages. As a result, most published code lists come from **private compliance blogs and corporate data portals** (`secondary source only`), supplemented by **observed live CINs** (`real example found`) and **official Gazette/PIB releases** (`official`).

### Provenance Legend
- **`official`**: Directly confirmed in an official Government of India notification or PIB release.
- **`real example found`**: Directly observed in an accessible, HTTP-200 company/entity record in addition to compliance guides.
- **`secondary source only`**: Documented in private CA/CS blogs or corporate data trackers without a standalone official MCA lookup table.

### State & RoC Codes (Positions 7–8)

| Code | Label | Provenance | Primary Source |
|---|---|---|---|
| `AN` | Andaman and Nicobar Islands | secondary source only | [FalconEbiz](https://www.falconebiz.com/blogs/cin-number-meaning-format-and-state-codes-explained.html) |
| `AP` | Andhra Pradesh (also pre-2014 Telangana) | secondary source only | [FalconEbiz](https://www.falconebiz.com/blogs/cin-number-meaning-format-and-state-codes-explained.html) |
| `AR`, `AS`, `BR`, `CH`, `GA`, `GJ`, `HP`, `HR`, `JH`, `KL`, `LD`, `ML`, `MN`, `MP`, `MZ`, `NL`, `PB`, `PY`, `RJ`, `TR` | Standard State / UT codes | secondary source only | [CS Pratik](https://learn.cspratik.com/docs/other-resources/state-codes-cin-format/) |
| `CT` | Chhattisgarh | real example found | [FalconEbiz Company Record (`U40100CT2008SGC020994`)](https://www.falconebiz.com/company/CHHATTISGARH-STATE-POWER-TRADING-COMPANY-LIMITED-U40100CT2008SGC020994) |
| `DD`, `DN` | Daman and Diu / Dadra and Nagar Haveli *(legacy codes; merged in 2020)* | secondary source only | [FalconEbiz](https://www.falconebiz.com/blogs/cin-number-meaning-format-and-state-codes-explained.html) |
| `DL`, `UP`, `WB` | Delhi, Uttar Pradesh, West Bengal | secondary source only | [FalconEbiz](https://www.falconebiz.com/blogs/cin-number-meaning-format-and-state-codes-explained.html) |
| `JK`, `LH`, `SK` | Jammu & Kashmir, Ladakh, Sikkim | secondary source only | [FalconEbiz](https://www.falconebiz.com/blogs/cin-number-meaning-format-and-state-codes-explained.html) |
| `KA` | Karnataka | real example found | [FalconEbiz (`L85110KA1981PLC013115`)](https://www.falconebiz.com/blogs/cin-number-meaning-format-and-state-codes-explained.html) |
| `MH` | Maharashtra | real example found | [SalaryBox (`L17110MH1973PLC019786`)](https://salarybox.in/company-details-finder-search-by-cin-gst-name-salarybox/) |
| `TN` | Tamil Nadu | real example found | [Shri Narayani Nidhi Ltd (`U74120TN2012PLN086751`)](https://shrinarayaninidhi.com/) |
| `OD` / `OR` | Odisha (newer / older) | secondary source only | [FalconEbiz](https://www.falconebiz.com/blogs/cin-number-meaning-format-and-state-codes-explained.html) / [SalaryBox](https://salarybox.in/company-details-finder-search-by-cin-gst-name-salarybox/) |
| `TS` / `TG` | Telangana (newer / older) | secondary source only | [SalaryBox](https://salarybox.in/company-details-finder-search-by-cin-gst-name-salarybox/) |
| `UT` / `UR` | Uttarakhand (newer / older) | secondary source only | [SalaryBox](https://salarybox.in/company-details-finder-search-by-cin-gst-name-salarybox/) |
| `PN`, `TZ` | Maharashtra (RoC Pune), Tamil Nadu (RoC Coimbatore) | secondary source only | [FalconEbiz](https://www.falconebiz.com/blogs/cin-number-meaning-format-and-state-codes-explained.html) |
| `DC`, `MR`, `ME`, `UW`, `WR` | 2026 RoCs: Delhi-II, Mumbai-II, Nagpur, UP-II (Noida), Kolkata-II | secondary source only *(RoC creation itself is `official`)* | [FalconEbiz](https://www.falconebiz.com/blogs/cin-number-meaning-format-and-state-codes-explained.html), [SalaryBox](https://salarybox.in/company-details-finder-search-by-cin-gst-name-salarybox/); RoC split: [PIB PRID 2210213](https://www.pib.gov.in/PressReleasePage.aspx?PRID=2210213&reg=3&lang=1) |

### Company Type Codes (Positions 13–15)

| Code | Label in App | Provenance | Primary Source |
|---|---|---|---|
| `PLC` | Public limited company | real example found | [SalaryBox (`L17110MH1973PLC019786`)](https://salarybox.in/company-details-finder-search-by-cin-gst-name-salarybox/) |
| `PTC` | Private limited company | real example found | [FalconEbiz (`U72900MH2016PTC281055`)](https://www.falconebiz.com/blogs/cin-number-meaning-format-and-state-codes-explained.html) |
| `SGC` | State government company | real example found | [FalconEbiz Company Record (`U40100CT2008SGC020994`)](https://www.falconebiz.com/company/CHHATTISGARH-STATE-POWER-TRADING-COMPANY-LIMITED-U40100CT2008SGC020994) |
| `PLN` | Public Nidhi company | real example found | [Shri Narayani Nidhi Ltd (`U74120TN2012PLN086751`)](https://shrinarayaninidhi.com/) |
| `OPC`, `GOI`, `NPL`, `FTC`, `FLC`, `GAP`, `GAT`, `ULL`, `ULT` | Remaining company classifications | secondary source only | [TaxGuru](https://taxguru.in/company-law/understanding-corporate-identification-number-cin.html), [FalconEbiz](https://www.falconebiz.com/blogs/cin-number-meaning-format-and-state-codes-explained.html), [CS Pratik](https://learn.cspratik.com/docs/other-resources/state-codes-cin-format/) |

### Key Disagreements Found Across Sources
1. **2026 RoC codes (`DC`, `MR`, `ME`, `UW`, `WR`)**: MCA notifications (`S.O. 4850(E)` / `S.O. 6112(E)`) and [PIB PRID 2210213](https://www.pib.gov.in/PressReleasePage.aspx?PRID=2210213&reg=3&lang=1) establish the new RoCs effective 16 February 2026 without publishing the 2-letter CIN codes (and `WR-I`/`WR-II` in the PIB release refers to Western Region Regional Directorates, not Kolkata-II). [CS Pratik](https://learn.cspratik.com/docs/other-resources/state-codes-cin-format/) still maps those RoCs to `DL`, `MH`, `UP`, and `WB`, whereas [FalconEbiz](https://www.falconebiz.com/blogs/cin-number-meaning-format-and-state-codes-explained.html) and [SalaryBox](https://salarybox.in/company-details-finder-search-by-cin-gst-name-salarybox/) report `DC`, `MR`, `ME`, `UW`, and `WR` in new 2026 CINs. This tool marks them valid with the neutral note `"New Registrar code introduced in 2026"`.
2. **`CG` vs `CT` (Chhattisgarh)**: [CS Pratik](https://learn.cspratik.com/docs/other-resources/state-codes-cin-format/) lists `CG`, whereas [FalconEbiz](https://www.falconebiz.com/blogs/cin-number-meaning-format-and-state-codes-explained.html) and live Chhattisgarh company records (such as `U40100CT2008SGC020994`) use `CT`. No real CIN containing `CG` was found; therefore `CG` is rejected with `"Chhattisgarh appears as CT in CINs"`.
3. **`FLC` meaning**: [TaxGuru](https://taxguru.in/company-law/understanding-corporate-identification-number-cin.html), [CS Pratik](https://learn.cspratik.com/docs/other-resources/state-codes-cin-format/), and [Razorpay](https://razorpay.com/rize/blogs/corporate-identification-number/) define `FLC` as *Financial Lease Company (Public Limited)*, whereas [FalconEbiz](https://www.falconebiz.com/blogs/cin-number-meaning-format-and-state-codes-explained.html) defines `FLC` as *Public company that is a subsidiary of a foreign company*. The main table displays `"Public company (FLC)"` and surfaces the disagreement in an info note.
4. **`ULT` / `ULL` on Razorpay**: [Razorpay](https://razorpay.com/rize/blogs/corporate-identification-number/) labels `ULT` as "Unlimited Liability Trust" and omits `OPC` from its Section-5 list; [TaxGuru](https://taxguru.in/company-law/understanding-corporate-identification-number-cin.html), [CS Pratik](https://learn.cspratik.com/docs/other-resources/state-codes-cin-format/), and [FalconEbiz](https://www.falconebiz.com/blogs/cin-number-meaning-format-and-state-codes-explained.html) consistently define `ULL` as Public unlimited liability company and `ULT` as Private unlimited liability company.
5. **`PLN` omission**: `PLN` appears in live Nidhi company CINs (`U74120TN2012PLN086751`), while older guides omit `PLN` from their tables (older Nidhi companies often use `PLC`).

### Source Verification Audit (Re-opening Check)
- **Verified HTTP 200 and checked on-page tokens**:
  - `falconebiz.com` CIN guide: contains all 47 accepted state/RoC codes and 12 company types; **does not contain `CG` or `PLN`**.
  - `learn.cspratik.com` state-codes guide: contains 36 state codes (`CG` instead of `CT`; omits `LH`, `OD`, `TS`, `UR`, `PN`, `TZ`, `DC`, `ME`, `UW`, `WR`, `PLN`; mentions `Mumbai II` under `MH`).
  - `salarybox.in` finder guide: contains `DC`, `MR`, `ME`, `UW`, `WR`, `PN`, `TZ`, `OD/OR`, `TS/TG`, `UT/UR`, `L17110MH1973PLC019786`, `AAB-1234`.
  - `taxguru.in` CIN guide: contains the 12 main company type codes; **does not contain `PLN` or the lower year bound `1850`** (`1850` comes from the assignment specification / Joint Stock Companies Act, 1850).
  - `razorpay.com` CIN blog: contains 11 company type codes; **omits `OPC` in its Section-5 list and omits `PLN`**.
  - `pib.gov.in` PRID 2210213: confirms the 6 new RoC offices (`Delhi- II`, `Mumbai-II`, `Nagpur`, `Noida`, `Kolkata-II`, `Haryana`); **does not list 2-letter CIN codes**.
  - `indiafilings.com` LLPIN guide: confirms `AAA-NNNN` format.
  - `shrinarayaninidhi.com/`: confirms live `PLN` CIN (`U74120 TN2012 PLN 086751`).
  - `falconebiz.com` CSPGCL/CSPTCL trading company page: confirms live `CT` + `SGC` CIN (`U40100CT2008SGC020994`).
- **Could not be re-opened directly from local Python**:
  - `zaubacorp.com`: returned `HTTP 403 Forbidden` (bot protection).
  - `legaljini.com`, `incorpx.io`, `en.wikipedia.org`, `tracxn.com`: failed TLS certificate verification under the local environment clock (`2026-12-29`).

---

## Known Limits
- **Format-only verification**: A valid format check never proves a CIN or LLPIN exists on MCA21, nor that the company is active or in good standing.
- **NIC industry codes**: Positions 2–6 are checked as 5 numeric digits (`00000–99999`), not against historical NIC-1998/2004/2008 lookup tables.
- **Sequential bounds**: Does not validate MCA serial ranges by year/state beyond rejecting `000000` (CIN) and `0000` (LLPIN).
- **Display window**: For large batches (e.g., 5,000 lines), all rows are validated immediately and included in summary counts, search, filtering, and CSV export, while the DOM renders incrementally (100 rows initially, expandable to all rows) to keep scrolling smooth on mobile devices.
