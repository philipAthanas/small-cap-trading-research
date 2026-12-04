# Small-Cap Earnings Research

**Financial Data Engineering · Empirical Research · Agentic Software Development**

## Project Overview

Small-Cap Earnings Research is a modular research application designed to identify and evaluate recurring stock price patterns around quarterly earnings announcements.

The project evolved from an initial Excel-based valuation model into an automated Node.js research pipeline that combines fundamental company data, candidate scoring, historical price analysis and empirical research.

The primary objective is to investigate whether recurring market behavior can provide a reliable foundation for developing trading strategies.

## Core Features

-   Automated construction of a stock universe
-   Fundamental company screening
-   Multi-factor candidate scoring
-   Earnings date resolution
-   Historical pre- and post-earnings price analysis
-   Automated Excel reporting
-   Research data archiving
-   Database-supported empirical analysis

## Technology Stack

| Technology   | Purpose                                        |
| ------------ | ---------------------------------------------- |
| Node.js      | Application runtime and pipeline orchestration |
| JavaScript   | Business logic and data processing             |
| FMP API      | Financial market and fundamental data          |
| EarningsAPI  | Earnings date resolution                       |
| DuckDB       | Historical research and analytical database    |
| SQL          | Database queries and empirical analysis        |
| JSON         | Structured data exchange                       |
| Excel        | Research reporting and result validation       |
| Git / GitHub | Version control                                |
| ChatGPT      | Research, architecture and specification       |
| OpenAI Codex | Agentic software implementation                |

## System Architecture

The application follows a modular pipeline architecture. Individual processing steps are executed sequentially by a central orchestration module.

```mermaid
flowchart TD
    A[Build Stock Universe] --> B[Fetch Screening Data]
    B --> C[Fundamental Screening]
    C --> D[Candidate Scoring]
    D --> E[Resolve Earnings Dates]
    E --> F[Pre-Earnings Analysis]
    F --> G[Post-Earnings Analysis]
    G --> H[Consolidate Results]
    H --> I[Excel Reporting]
    I --> J[Research Archive]
    J -. Separate research process .-> K[DuckDB Research Database]
    K --> L[Empirical Analysis]
```

### Pipeline Components

| Step | Component                    | Responsibility                                     |
| ---- | ---------------------------- | -------------------------------------------------- |
| 01   | Build Universe               | Define the stock universe                          |
| 02   | Fetch Screening Raw Data     | Retrieve fundamental company data                  |
| 03   | Build Screening              | Apply fundamental screening criteria               |
| 04   | Build Candidate Score        | Evaluate and prioritize research candidates        |
| 05   | Resolve Earnings Dates       | Identify relevant earnings announcement dates      |
| 06   | Build Pre-Earnings Behavior  | Analyze historical price movements before earnings |
| 07   | Build Post-Earnings Behavior | Analyze historical price movements after earnings  |
| 08   | Build Behavior Preview       | Consolidate research results                       |
| 09   | Write Excel Workbook         | Generate a human-readable research interface       |
| 10   | Archive Research Run         | Archive completed research runs                    |

### Engineering Principles

-   Separation of responsibilities
-   Modular and independently executable processing steps
-   Centralized pipeline orchestration
-   Sequential execution using async/await
-   Process-level error handling
-   Execution status logging
-   Separation of operational processing and historical research
-   Archiving of successfully completed research runs

## Agentic Development Workflow

This project was developed through a structured collaboration between human expertise and artificial intelligence.

Rather than using AI exclusively as a coding assistant, the development process deliberately separates product ownership, system design, implementation and quality assurance.

```mermaid
flowchart TD
    A[Domain Research and Product Vision] --> B[System Architecture]
    B --> C[Milestones and Requirements]
    C --> D[Ticket Specification]
    D --> E[AI-Driven Implementation]
    E --> F[Testing and Critical Review]
    F --> G{Definition of Done}
    G -->|Accepted| H[Ticket Completed]
    G -->|Revision Required| D
```

### Human Responsibilities

-   Product vision and product ownership
-   Domain research and critical evaluation
-   System architecture and technology decisions
-   Requirements engineering
-   Milestone definition and prioritization
-   Ticket specification
-   Evaluation of AI-generated solutions
-   Functional validation and quality assurance
-   Definition of Done and acceptance decisions

### AI Responsibilities

-   Support with domain research
-   Exploration of technical solutions
-   Architecture discussions
-   Code generation and implementation
-   Refactoring and debugging support
-   Test development support
-   Documentation
-   Support with empirical data analysis

ChatGPT initially supported research, system design and code generation. OpenAI Codex subsequently took over implementation tasks based on defined development tickets.

Development tasks were centrally managed in Excel, with explicit objectives, requirements and acceptance criteria.

The central principle of this approach is that implementation can be delegated, but responsibility for the result remains with the human.

## Quality Assurance

Quality assurance is an integral part of the development workflow.

The project emphasizes:

-   Clearly defined development requirements
-   Incremental implementation
-   Functional testing of individual components
-   Validation of intermediate results
-   Critical review of AI-generated solutions
-   Verification of financial data and research results
-   Explicit acceptance criteria
-   Controlled completion of development tickets

Research hypotheses and technical solutions are evaluated critically rather than accepted solely on the basis of AI-generated recommendations.

## Empirical Research

A separate historical research process investigated 2,699 earnings events to identify recurring patterns in stock price behavior.

Although recurring patterns were identified, their predictive strength was insufficient to establish a reliable trading strategy.

This result illustrates an important principle of the project: empirical evidence takes precedence over initial assumptions and expected outcomes.

The application is a research tool, not a validated trading system.

## Installation and Execution

### Prerequisites

-   Node.js
-   npm
-   Valid API credentials for the required financial data providers

### Install Dependencies

```bash
npm install
```

### Configuration

API credentials are managed locally through environment variables.

The `.env` file is excluded from version control and is not included in this repository.

### Run the Research Pipeline

Execute the following command from the project root:

```bash
node src/runPipeline.js
```

The pipeline executes the individual processing modules sequentially and archives the completed research run.

If a processing step fails, pipeline execution is terminated.

**Important:** Running the pipeline may trigger external API requests. API subscriptions, usage limits and associated costs depend on the respective data providers.

## Project Status

| Area                       | Status          |
| -------------------------- | --------------- |
| Modular research pipeline  | Implemented     |
| Fundamental screening      | Implemented     |
| Candidate scoring          | Implemented     |
| Earnings date resolution   | Implemented     |
| Historical price analysis  | Implemented     |
| Excel reporting            | Implemented     |
| Research archiving         | Implemented     |
| DuckDB research database   | Implemented     |
| Empirical pattern analysis | Conducted       |
| Validated trading strategy | Not established |
| Live trading integration   | Not implemented |

## Project Background

-   **Development period:** 2026
-   **Estimated project effort:** 200–300 hours
-   **Project type:** Independent software and research project
-   **Development approach:** Agentic Software Engineering
-   **Primary roles:** Product Owner, Software Architect, Researcher and AI Development Coordinator

## Disclaimer

This application was developed for research and educational purposes.

It does not provide financial advice or guarantee profitable trading results.

External financial data is subject to the licensing terms and usage restrictions of the respective data providers.

---

_Beyond Coding. Building software in the age of artificial intelligence._
