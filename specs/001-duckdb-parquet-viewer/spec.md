# Feature Specification: DuckDB Parquet Viewer

**Feature Branch**: `001-duckdb-parquet-viewer`  
**Created**: 2026-04-02  
**Status**: Draft  
**Input**: User description: "i want to test out duckdb for parsing parquet data. lets init a basic react app, with a data table and a url input to get a parquet file"

## Clarifications

### Session 2026-04-02

- Q: What query should run automatically when a Parquet file is first loaded? → A: SELECT * — all rows, displayed in the main data table.
- Q: Should there be a way to run custom SQL queries? → A: Yes — a dedicated SQL debugging console where users can type and execute arbitrary SQL against the loaded file.
- Q: Where do SQL console query results appear? → A: Results replace the main data table, so the table always shows the output of the most recently executed query.
- Q: Should results be row-limited? → A: Yes — cap at a fixed limit (e.g., 1,000 rows) with a visible "showing first N rows" notice; applies to both the initial SELECT * and console queries.
- Q: Should the SQL console retain query history within a session? → A: No — fresh input each time, no history.
- Q: How does the user return to the default full-data view after running console queries? → A: A "Reset" button re-runs SELECT * and restores the default table view.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Load Parquet File and View All Data (Priority: P1)

A user opens the app, enters a URL pointing to a remote Parquet file, submits it, and immediately sees all rows returned by a `SELECT *` query rendered in the main data table.

**Why this priority**: This is the core interaction — loading a file and instantly seeing its full contents is the primary value of the tool.

**Independent Test**: Can be fully tested by entering a valid Parquet file URL, submitting, and confirming all rows and columns appear in the table automatically without any additional user action.

**Acceptance Scenarios**:

1. **Given** the app is open with an empty URL input, **When** the user enters a valid Parquet file URL and submits, **Then** all rows from the file are displayed in the data table with correct column headers.
2. **Given** the table is populated with data, **When** the user enters a new URL and submits, **Then** the table is replaced with the new file's full data.
3. **Given** the app is open, **When** the user submits without entering a URL, **Then** a clear validation message is shown and no data load is attempted.

---

### User Story 2 - Execute Custom SQL via Debugging Console (Priority: P2)

A user wants to filter, aggregate, or transform the loaded Parquet data. They open the SQL debugging console, type a query (e.g., `SELECT col1, COUNT(*) FROM data GROUP BY col1`), and execute it.

**Why this priority**: The SQL console is the key exploration tool — it allows users to go beyond the default view and interrogate the data freely.

**Independent Test**: Can be tested independently by loading a file, typing a valid SQL query in the console, executing it, and confirming results are displayed.

**Acceptance Scenarios**:

1. **Given** a Parquet file is loaded, **When** the user types a valid SQL query in the console and executes it, **Then** the main data table is replaced with the query results.
2. **Given** the user types a syntactically invalid SQL query and executes it, **Then** a clear error message describing the SQL error is shown in the console and the current table contents remain unchanged.
3. **Given** the user types a query that returns zero rows, **Then** the table shows an empty state with a "no results" indicator rather than appearing broken.
4. **Given** the table shows custom query results, **When** the user clicks "Reset", **Then** the default `SELECT *` results are restored in the table.

---

### User Story 3 - Handle Load Errors Gracefully (Priority: P3)

A user enters a URL that is unreachable, returns a non-Parquet file, or is malformed. The app communicates the problem clearly without crashing.

**Why this priority**: Error states are common in data exploration; clear feedback prevents confusion and allows the user to correct their input.

**Independent Test**: Can be tested by submitting invalid/unreachable URLs and confirming descriptive error messages appear without breaking the UI or console.

**Acceptance Scenarios**:

1. **Given** the user submits an invalid or malformed URL, **Then** an error message explains the URL could not be fetched.
2. **Given** the user submits a URL that returns a non-Parquet file, **Then** an error message explains the file format is not supported.
3. **Given** a network error occurs during fetch, **Then** an error message is shown and the previous table state (if any) is preserved.

---

### User Story 4 - Browse Large Datasets (Priority: P4)

A user loads a Parquet file with many rows and columns. The table remains usable with scrolling or pagination so the full dataset can be explored.

**Why this priority**: Parquet files are often large; a table that freezes or truncates silently limits exploratory value.

**Independent Test**: Can be tested by loading a file with 1000+ rows and confirming the table renders without freezing and supports scrolling through the data.

**Acceptance Scenarios**:

1. **Given** a Parquet file with more than 500 rows is loaded, **When** the table renders, **Then** rows are paginated or scrollable so the page remains responsive.
2. **Given** a Parquet file with many columns, **When** the table renders, **Then** horizontal scrolling is available to view all columns.

---

### Edge Cases

- What happens when the Parquet file is empty (zero rows)?
- What happens when the file at the URL is very large (hundreds of MB)?
- How does the system handle Parquet files with nested or complex column types?
- What happens when the URL requires authentication or redirects?
- How does the app behave when the user rapidly submits multiple URLs in quick succession?
- What happens when a SQL console query returns a very large number of rows?
- How are SQL errors (syntax errors, referencing non-existent columns) surfaced to the user?

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST provide a URL input field where users can enter the address of a remote Parquet file.
- **FR-002**: System MUST provide a submit action to initiate loading the Parquet file from the given URL.
- **FR-003**: System MUST fetch and parse the Parquet file from the provided URL, extracting all rows and column metadata.
- **FR-004**: System MUST automatically execute a `SELECT *` query against the loaded file and display results in the main data table immediately after load, capped at a fixed row limit (default: 1,000 rows).
- **FR-004a**: System MUST display a visible notice (e.g., "Showing first 1,000 rows") when results are capped, so users know the full dataset may contain more rows.
- **FR-005**: System MUST display parsed data in a tabular format with column headers and data rows.
- **FR-006**: System MUST show a loading indicator while the file is being fetched and parsed.
- **FR-007**: System MUST display a descriptive error message when the URL is invalid, unreachable, or returns an unsupported file format.
- **FR-008**: System MUST support horizontal scrolling for tables with many columns.
- **FR-009**: System MUST handle datasets with 500+ rows without making the application unresponsive, using pagination or row virtualization.
- **FR-010**: System MUST replace previous table data when a new URL is submitted successfully.
- **FR-011**: System MUST validate that the URL input is non-empty before attempting a fetch.
- **FR-012**: System MUST provide a SQL debugging console where users can type and execute arbitrary SQL queries against the currently loaded Parquet file.
- **FR-013**: System MUST display SQL query results by replacing the main data table with the query output when a console query executes successfully, capped at the same fixed row limit with a visible notice if exceeded.
- **FR-014**: System MUST display a descriptive error message in the console when a SQL query fails (syntax error, invalid column, etc.); the current table contents MUST remain unchanged on failure.
- **FR-015**: The SQL console MUST be available only when a Parquet file has been successfully loaded (disabled or hidden otherwise).
- **FR-016**: System MUST provide a "Reset" button that re-runs the default `SELECT *` query and restores the main data table to the full initial view.

### Key Entities

- **Parquet File**: A columnar data file fetched from a remote URL; has a schema (column names and types) and zero or more rows of data.
- **Table View**: The rendered representation of a query's results; includes column headers and data rows.
- **URL Input**: The user-provided address used to locate the Parquet file; validated for non-emptiness before use.
- **SQL Console**: An interactive text input area where users type and execute SQL queries against the loaded Parquet file; displays results or errors inline.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Users can go from entering a URL to seeing all data in the table in under 5 seconds for files up to 10 MB on a standard broadband connection.
- **SC-002**: The application remains interactive (no freezing or unresponsive UI) when displaying Parquet files with up to 10,000 rows.
- **SC-003**: 100% of error states (invalid URL, fetch failure, unsupported format, empty input, SQL errors) surface a visible, descriptive message — no silent failures.
- **SC-004**: The table correctly displays all columns and data types present in the Parquet file schema without data loss or truncation of column names.
- **SC-005**: Users can successfully load, view, and query data from any publicly accessible Parquet file URL on the first attempt without assistance.
- **SC-006**: SQL queries entered in the console produce visible results or an error message within 3 seconds for datasets up to 10,000 rows.

## Assumptions

- Users have a modern web browser with JavaScript enabled; no backend server is required — all parsing and querying happen client-side.
- Parquet files are publicly accessible via HTTP/HTTPS without authentication headers (CORS-permissive).
- The initial scope targets desktop-width viewports; mobile layout optimization is out of scope for v1.
- File sizes up to ~50 MB are considered in-scope; files larger than that may display a warning or be deferred.
- No user accounts, saved URL history, or persistence between sessions is required for v1.
- The app is a single-page application with no routing or multi-view navigation needed.
- Column type display (e.g., integers shown as numbers, strings as text) is sufficient; advanced type formatting (dates, decimals) is a stretch goal.
- The SQL console queries only the currently loaded Parquet file; cross-file joins or external data sources are out of scope for v1.
- The SQL console does not retain query history; each session starts with a blank input.
