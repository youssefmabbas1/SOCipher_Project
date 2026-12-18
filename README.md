<div align="center">

# SOCipher

### AI-Assisted Security Operations Center Platform

**From security alert to evidence-driven incident investigation.**

[![Project](https://img.shields.io/badge/Project-SOCipher-0F172A?style=for-the-badge)](#overview)
[![AI](https://img.shields.io/badge/Agentic_RAG-6366F1?style=for-the-badge)](#ai-investigation-engine)
[![Deployment](https://img.shields.io/badge/Docker-2496ED?style=for-the-badge&logo=docker&logoColor=white)](#getting-started)
[![Lab](https://img.shields.io/badge/Environment-Controlled_SOC_Lab-059669?style=for-the-badge)](#simulation-and-incident-routing)

[Overview](#overview) · [Features](#key-features) · [Architecture](#system-architecture) · [AI Engine](#ai-investigation-engine) · [Simulation](#simulation-and-incident-routing) · [Setup](#getting-started) · [Demo](#interactive-lab-demonstration) · [Testing](#testing-and-validation) · [Team](#project-team)

</div>

---

## Overview

**SOCipher** is a web-based Security Operations Center (SOC) platform designed to centralize security alert monitoring, incident tracking, AI-assisted investigations, analyst collaboration, and management oversight.

The platform combines a **PHP MVC application**, a **Node.js AI investigation engine**, relational databases, and a controlled security simulation environment. It supports three distinct user roles: SOC 1 Analyst, SOC 2 Analyst, and SOC Manager.

Instead of treating alerts as isolated records, SOCipher connects each alert to its investigation, supporting evidence, incident history, assignment, SLA deadline, and final outcome.

> [!NOTE]
> SOCipher is an academic and controlled-lab platform. It is not a production SIEM, nor does an AI-generated report guarantee that a threat has been confirmed or mitigated.

## Key Features

| Capability | What SOCipher provides |
| :--- | :--- |
| **SOC dashboards** | Role-specific views with 7-, 30-, and 90-day alert trends, incidents, and operational activity |
| **Alert and log monitoring** | Centralized visibility into incoming security events and associated records |
| **Incident management** | Case tracking, analyst assignment, status updates, escalation, and resolution |
| **AI-assisted investigation** | Structured triage, planning, evidence collection, analysis, and reflection |
| **Agentic RAG** | Retrieval of relevant historical case context for the investigation |
| **MCP integration** | Access to configured evidence and intelligence tools through a common interface |
| **Controlled simulation** | Scheduled alert release and severity-based incident routing |
| **SLA monitoring** | Resolution deadlines based on alert arrival and configured targets |
| **Live updates** | Server-Sent Events (SSE) and frontend state synchronization |
| **Role-based access** | Approval and permissions tailored to SOC 1, SOC 2, and Manager responsibilities |
| **Analyst feedback** | Review and correction of AI investigation findings within permitted workflows |
| **Management oversight** | Account management, incident assignment, operational reports, escalations, and combined analyst/AI CSV export |

## SOC Roles

Click any role below to explore its responsibilities.

<details open>
<summary><strong>🟦 SOC 1 Analyst — Monitoring &amp; Triage</strong></summary>

<br>

The first level of SOC operations focuses on incoming alerts and initial assessment.

- Monitor the alert queue and operational dashboard.
- Review alert details, related logs, and supporting evidence.
- Inspect available AI investigation findings.
- Triage alerts and escalate cases that require deeper investigation.
- Follow ticket progress and incident history.

</details>

<details>
<summary><strong>🟪 SOC 2 Analyst — Investigation &amp; Response</strong></summary>

<br>

The second level handles assigned incidents that require deeper analysis and human review.

- Review assigned and escalated incidents.
- Examine AI reports, evidence, and verification status.
- Record investigation notes and resolution details.
- Prepare authorized responses within the controlled simulation.
- Submit analyst feedback where permitted.
- Escalate cases requiring a management decision.

</details>

<details>
<summary><strong>🟨 SOC Manager — Governance &amp; Oversight</strong></summary>

<br>

The Manager supervises analysts and the overall incident management process.

- Review incidents and operational performance.
- Assign or oversee the distribution of cases.
- Handle escalations and monitor SLA deadlines.
- Approve and manage analyst accounts.
- Review investigation outcomes and analyst feedback.
- Manage incident status and operational settings within role permissions.
- Export combined analyst and AI activity reports for the active intake run.

</details>

### Role workflow

```mermaid
flowchart LR
    A["Incoming security alerts"] --> B["SOC 1<br/>Monitoring and triage"]
    B --> C["SOC 2<br/>Investigation and response"]
    C --> D["SOC Manager<br/>Oversight and decisions"]
    C --> E["Resolution"]
    D --> E
    E --> F["Incident history and reporting"]
    AI["AI investigation engine"] -. "Evidence & findings" .-> B
    AI -. "Investigation support" .-> C
    AI -. "Review visibility" .-> D
```

## System Architecture

SOCipher separates the presentation, application logic, investigation engine, persistence, and external integrations so that each component can evolve independently.

```mermaid
flowchart TB
    subgraph Users["Role-based web interface"]
        L1["SOC 1"]
        L2["SOC 2"]
        M["SOC Manager"]
    end

    subgraph App["Docker application services"]
        WEB["PHP MVC application"]
        SIM["Scheduled alert simulation"]
        AI["Node.js AI investigation engine"]
        MCP["MCP tool interface"]
        LAB["Controlled firewall and endpoint simulators"]
    end

    subgraph Data["Persistent data"]
        D1[("socipher_data<br/>Operational records")]
        D2[("socipher_ai<br/>AI records and evidence")]
    end

    subgraph Services["AI and configured integrations"]
        O["Ollama<br/>Local inference and embeddings"]
        P[("Pinecone<br/>Vector memory")]
        V["Reputation and threat intelligence"]
        T["LangSmith<br/>Optional tracing"]
    end

    L1 --> WEB
    L2 --> WEB
    M --> WEB
    WEB <--> D1
    WEB <--> AI
    SIM --> D1
    SIM --> AI
    AI <--> D1
    AI <--> D2
    AI <--> O
    AI <--> P
    AI --> MCP
    MCP <--> V
    WEB --> LAB
    MCP --> LAB
    AI -. "Optional trace" .-> T
```

### Technology stack

<div align="center">

[![PHP](https://img.shields.io/badge/PHP-777BB4?style=for-the-badge&logo=php&logoColor=white)](#system-architecture)
[![Node.js](https://img.shields.io/badge/Node.js-339933?style=for-the-badge&logo=node.js&logoColor=white)](#ai-investigation-engine)
[![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)](#live-dashboard-updates)
[![MariaDB](https://img.shields.io/badge/MariaDB-003545?style=for-the-badge&logo=mariadb&logoColor=white)](#data-architecture)
[![Docker](https://img.shields.io/badge/Docker-2496ED?style=for-the-badge&logo=docker&logoColor=white)](#getting-started)
[![Ollama](https://img.shields.io/badge/Ollama-111827?style=for-the-badge&logo=ollama&logoColor=white)](#ai-investigation-engine)
[![Pinecone](https://img.shields.io/badge/Pinecone-0F766E?style=for-the-badge)](#agentic-rag-and-memory)
[![MCP](https://img.shields.io/badge/Model_Context_Protocol-6D28D9?style=for-the-badge)](#mcp-and-intelligence-integrations)

</div>

| Layer | Technology / approach |
| :--- | :--- |
| Web application | PHP, Model–View–Controller, OOP |
| Interface and live state | HTML, CSS, JavaScript, SSE, Observer pattern |
| Investigation service | Node.js, multi-stage agent pipeline |
| Local language model | Ollama, `qwen3.5:2b` |
| Embeddings | `nomic-embed-text` |
| Relational storage | MariaDB / MySQL-compatible SQL, PHP PDO and Node.js repositories |
| Vector memory | Pinecone |
| Evidence integrations | MCP, MITRE ATT&CK lookup, configured reputation services |
| AI tracing | LangSmith (when configured) |
| Deployment | Docker Compose, Windows PowerShell setup scripts |

## AI Investigation Engine

SOCipher uses an agent-based investigation pipeline that organizes evidence collection and analysis into distinct stages. The engine saves the report and its verification status before the incident workflow applies its routing policy.

```mermaid
flowchart TD
    A["Released alert"] --> B["SOC 1 Agent<br/>Triage"]
    B --> C["Planner Agent<br/>Investigation plan"]
    C --> D["Collect relevant context and evidence"]
    D --> E["SOC 2 Agent<br/>Detailed analysis"]
    E --> F["Manager Agent<br/>Assessment and review"]
    F --> G["Reflection Agent<br/>Check and validate"]
    G --> H["Persist report, evidence and verification status"]
    H --> I["Severity-based simulation routing"]
    MEMORY[("Pinecone historical memory")] <--> D
    TOOLS["MCP and configured intelligence tools"] --> D
    MODEL["Ollama local language model"] -.-> B
    MODEL -.-> E
    MODEL -.-> G
```

<details>
<summary><strong>Explore the AI agent responsibilities</strong></summary>

<br>

| Agent | Responsibility |
| :--- | :--- |
| SOC 1 Agent | Establish the initial context and triage assessment. |
| Planner Agent | Determine the evidence and contextual checks relevant to the case. |
| SOC 2 Agent | Analyze gathered evidence and develop investigation findings. |
| Manager Agent | Assess the investigation and support consistent reporting. |
| Reflection Agent | Review findings for quality, consistency, and verification. |

The common agent abstraction provides a reusable execution flow, structured outputs, and validation. Investigation deadlines are handled separately so unavailable or slow AI services do not silently turn unverified results into confirmed findings.

</details>

### Agentic RAG and memory

Retrieval-Augmented Generation (RAG) supplies relevant historical information to the investigation engine instead of relying only on the language model's existing knowledge.

- Ollama creates embeddings from relevant case context.
- Pinecone stores and retrieves semantically similar case memory.
- Relevant previous findings can inform the agent's reasoning.
- SQL preserves the authoritative case records, evidence, and memory metadata.
- The investigation retains the distinction between evidence, generated assessment, and verification.

```mermaid
flowchart LR
    A["Current case"] --> B["Ollama embeddings"]
    B --> C[("Pinecone vector search")]
    C --> D["Relevant historical context"]
    A --> E["Agentic investigation"]
    D --> E
    E --> F["Structured findings"]
    F --> G[("SQL report and evidence")]
```

### MCP and intelligence integrations

<details>
<summary><strong>Explore the integration layer</strong></summary>

<br>

| Integration | Purpose |
| :--- | :--- |
| Model Context Protocol (MCP) | Common interface for the configured tools and evidence sources |
| MITRE ATT&CK | Reference context for identifying and explaining relevant security techniques |
| VirusTotal | Configured reputation enrichment |
| Ollama | Local model inference and embeddings |
| Pinecone | Semantic retrieval and historical case memory |
| LangSmith | Optional investigation tracing and observability |

Service access depends on configuration, API availability, and applicable permissions. Missing evidence or failed verification must remain visible rather than being represented as a confirmed threat.

</details>

## Simulation and Incident Routing

The simulation releases scheduled security alerts in a controlled environment. Every incoming case retains its **original alert severity**, while the AI engine investigates and records its findings.

| Source severity | Simulation routing |
| :--- | :--- |
| 🟢 Low | Routine case; may be resolved administratively by the simulation workflow. |
| 🟡 Medium | Routine case; may be resolved administratively by the simulation workflow. |
| 🟠 High | Escalate to an eligible approved SOC 2 analyst. |
| 🔴 Critical | Escalate to an eligible approved SOC 2 analyst. |

```mermaid
flowchart TD
    A["Simulation releases alert"] --> B["Record arrival time and source severity"]
    B --> C["Open AI-owned incident and calculate SLA deadline"]
    C --> D["Run investigation and save report"]
    D --> E{"Case eligible for automated finalization?"}
    E -- "No" --> F["Preserve existing case"]
    E -- "Yes" --> G{"Original severity"}
    G -- "Low / Medium" --> H["Administrative simulation resolution"]
    G -- "High / Critical" --> I{"Eligible approved SOC 2 available?"}
    I -- "Yes" --> J["Assign to least-loaded eligible analyst"]
    I -- "No" --> K["Await assignment"]
    H --> L["Record outcome and retain verification state"]
    J --> L
    K --> L
```

> [!IMPORTANT]
> Administrative resolution in a simulation does not establish that a real threat has been remediated. AI verification status remains part of the record; failed verification or a timeout must not be presented as confirmed evidence. Existing human-owned or completed cases are protected from automated reassignment.

<details>
<summary><strong>Explore the High / Critical handoff sequence</strong></summary>

<br>

```mermaid
sequenceDiagram
    participant S as Alert simulation
    participant W as AI worker
    participant A as Investigation engine
    participant DB as MariaDB
    participant R as Workflow service
    participant L2 as SOC 2 analyst

    S->>W: Release alert
    W->>DB: Create incident and SLA deadline
    W->>A: Investigate case
    A-->>W: Findings, evidence and verification state
    W->>DB: Save report
    W->>R: Finalize simulation case
    R->>DB: Check ownership, severity and analyst eligibility
    alt Eligible analyst available
        R->>DB: Assign incident and preserve deadline
        DB-->>L2: Case available for review
    else No eligible analyst
        R->>DB: Retain case awaiting assignment
    end
```

</details>

### Incident lifecycle

Depending on assignment and role-authorized decisions, the incident can progress through the following documented states:

`Assigned` · `Escalated` · `Under Investigation` · `Escalated to Manager` · `Resolved` · `Closed`

### Live dashboard updates

The Security Alerts by Day charts support 7-, 30-, and 90-day views using recorded alert arrival times. All roles share the same aggregate alert counts while individual case visibility remains role-authorized. The configured display timezone (Africa/Cairo in the documented configuration) is applied to calendar-day totals.

Shared incident and alert information is synchronized through frontend state management and Server-Sent Events (SSE). This supports refreshed dashboards and status visibility without requiring users to manually reload the entire application. Dashboard refresh is distinct from the simulation alert-release clock.

### Manager performance and reporting

<details>
<summary><strong>Explore the combined analyst and AI CSV export</strong></summary>

<br>

The reporting workflow combines human analyst performance with the documented AI activity records:

| Report category | Included information |
| :--- | :--- |
| Analyst performance | Analyst operational performance metrics |
| AI alert processing | Alert and incident identifiers, processing stage, attempts and timestamps |
| AI investigation | Severity, status, verification, evidence and plan-step counts |
| AI response | Operation, decision state, verdict and simulated enforcement state |
| AI feedback | Outcome, reviewer reference and update time |

The Manager-only report uses the active SQL intake run. It omits raw evidence, secrets, and private feedback text. Unavailable AI data is identified as unavailable rather than fabricated.

</details>

## Data Architecture

SOCipher separates operational data from AI-related data while retaining links between cases, reports, evidence, and their associated memory.

| Data store | Responsibility |
| :--- | :--- |
| `socipher_data` | Alerts, logs, users, incidents, assets, notifications, configuration, and incident history |
| `socipher_ai` | Processing jobs, investigation reports, evidence, plans, analyst feedback, memory metadata, and response policy records |
| Pinecone | Vector embeddings for semantic retrieval of relevant historical case context |

```mermaid
flowchart LR
    WEB["PHP MVC application"] <--> OPS[("socipher_data")]
    AGENT["AI investigation engine"] <--> OPS
    AGENT <--> AIDB[("socipher_ai")]
    AIDB -. "Memory metadata" .-> VECTOR[("Pinecone")]
    AGENT <--> VECTOR
```

<details>
<summary><strong>Data design notes</strong></summary>

<br>

- MariaDB persists the platform's structured records and incident state.
- The PHP application accesses SQL through PDO; the Node.js service uses repositories.
- Selected relationships in the AI schema are application-level associations using run and ticket identifiers.
- Vector records are referenced by memory metadata rather than by SQL foreign keys across independent services.
- Stored evidence and verification states support traceability of AI-assisted decisions.

</details>

## Software Design Patterns

<details open>
<summary><strong>Explore architecture and implementation patterns</strong></summary>

<br>

| Design pattern | Application in SOCipher |
| :--- | :--- |
| **MVC** | Separates request coordination, domain data, and presentation into Controllers, Models, and Views. |
| **Strategy** | Swaps category-specific response and investigation behavior behind shared interfaces. |
| **Simple Factory** | Centralizes selection and construction of investigation strategies. |
| **Adapter** | Encapsulates communication with configured lab systems and MCP integrations. |
| **Repository** | Isolates persistence operations for alerts, incidents, evidence, and memory. |
| **Facade** | Simplifies database-pool queries, transactions, and closure through DatabaseConnection. |
| **Template Method** | Reuses common AI agent execution while supporting role-specific steps. |
| **Observer** | Notifies subscribed interface components when shared frontend state changes. |

</details>

<details>
<summary><strong>CRUD and object-oriented implementation</strong></summary>

<br>

| Operation | Implemented examples |
| :--- | :--- |
| Create | Register users and create incidents. |
| Read | View users, received alerts, logs, incidents and reports. |
| Update | Save investigation notes, assignments, user roles, SLA and settings. |
| Delete | Manager-controlled deletion of analyst accounts; controlled administrative incident reset. |

User accounts support full CRUD. Incidents support creation, reading and updating, with controlled administrative reset rather than an ordinary per-incident delete button. Original SIEM evidence is preserved.

The dashboard/report release source inventory documented **105 classes and one PHP interface**, with PHP middleware, models, controllers, adapters, JavaScript stores and the AI agent architecture.

</details>

## Project Structure

The following is a focused map of paths and components referenced in the Phase II design and deployment documentation, not an exhaustive filesystem listing.

```text
SOCipher/
├── app/
│   ├── Controllers/          # Request handling and role workflows
│   ├── Models/               # Domain and data access logic
│   │   ├── Strategies/       # Category-specific behavior
│   │   └── Adapters/         # Controlled integration interfaces
│   └── Views/                # Role-based frontend
│       └── Shared/js/       # Shared UI code and state store
├── AI agent/
│   ├── agents/               # AI role abstractions and implementations
│   ├── factories/            # Investigation strategy construction
│   ├── repositories/         # Relational persistence access
│   └── mcp/                  # MCP integration
├── docker/
│   └── database/
│       └── init/
│           ├── 01-socipher_data.sql
│           └── 02-socipher_ai.sql
├── compose.yaml
├── Setup-SOCipher.ps1
├── Start-SOCipher.ps1
└── Verify-SOCipher.ps1
```

## Getting Started

### Prerequisites

- Windows with PowerShell for the documented deployment
- Docker Desktop configured to use Linux containers
- Ollama installed and running locally
- Git, if cloning the repository
- Your own integration credentials for the optional/configured external services

### 1. Open the project

Clone this repository using GitHub's **Code** menu, or download the source ZIP and extract it.

Open PowerShell inside the inner SOCipher directory containing `compose.yaml`.

### 2. Prepare the local AI models

```powershell
ollama pull qwen3.5:2b
ollama pull nomic-embed-text
ollama list
```

Confirm that Ollama is reachable:

```powershell
Invoke-RestMethod http://127.0.0.1:11434/api/tags
```

### 3. Configure the environment

Use the environment configuration supplied with the project or set up local configuration according to your team's deployment instructions.

<details>
<summary><strong>Configuration checklist</strong></summary>

<br>

- [ ] Database connection and private credentials
- [ ] Ollama endpoint, model and embedding configuration
- [ ] Pinecone project and vector index configuration
- [ ] Reputation service credentials, if enabled
- [ ] LangSmith tracing credentials, if enabled
- [ ] Local controlled simulation settings

Actual environment variable names depend on the checked-out version. Do not copy real secret values into this README.

</details>

> [!WARNING]
> Never commit private `.env` files, API keys, database dumps, user credentials, or sensitive incident evidence. Before making the repository public, inspect both the files and Git history for secrets.

### 4. Start SOCipher

With Docker Desktop and Ollama running, start the Compose services:

```powershell
docker compose up -d --build
docker compose ps
```

If your checked-out release includes the supplied PowerShell scripts and your team uses the scripted setup, they provide an alternative:

```powershell
powershell -NoProfile -File .\Setup-SOCipher.ps1
powershell -NoProfile -File .\Start-SOCipher.ps1
```

### 5. Open the platform

<div align="center">

[![Open SOCipher](https://img.shields.io/badge/OPEN_SOCIPHER-localhost%3A3200-2563EB?style=for-the-badge&logo=googlechrome&logoColor=white)](http://localhost:3200)

</div>

The documented local deployment is available at **http://localhost:3200** after the services have started. Sign in using a valid account configured for your lab.

<details>
<summary><strong>Service status, verification, and troubleshooting</strong></summary>

<br>

Check configuration and running containers:

```powershell
docker version
docker compose config --quiet
docker compose ps
docker compose logs --tail 50 app
```

If your release contains the project verification script, run:

```powershell
powershell -NoProfile -File .\Verify-SOCipher.ps1
```

If the platform cannot connect to Ollama, verify that it is running and the required models appear in `ollama list`. If external AI integrations are unavailable, review their local configuration without exposing credentials.

</details>

<details>
<summary><strong>Stop the environment safely</strong></summary>

<br>

From the directory containing the Compose configuration:

```powershell
docker compose down
```

Avoid deleting volumes unless you intentionally want to remove persistent lab data and have a verified backup.

</details>

## Interactive Lab Demonstration

<details open>
<summary><strong>Run a controlled simulation walkthrough</strong></summary>

<br>

1. Sign in as a SOC 1 Analyst and review the dashboard and released alerts.
2. Observe the AI investigation report and its evidence / verification state.
3. Review the High or Critical case handoff from the authorized SOC 2 account.
4. Record appropriate investigation notes and review the incident status.
5. Open the SOC Manager dashboard to inspect assignment, SLA, reports and escalations.
6. Review incident history and the combined analyst/AI report where available.

The documented alert clock supports 30- or 60-second intervals. From the Compose project directory, inspect its status or control lab alert arrivals:

```powershell
docker compose exec app npm run clock -- status
docker compose exec app npm run clock -- interval 30
docker compose exec app npm run clock -- resume
```

To pause new simulated alerts:

```powershell
docker compose exec app npm run clock -- pause
```

Pausing arrivals does not shut down the application or cancel investigations already in progress.

</details>

## Interface Preview

The SOCipher interface is organized around its three operational roles and the shared AI-assisted investigation workflow.

<details>
<summary><strong>SOC 1 Dashboard</strong></summary>

<br>

Alert overview, security monitoring, ticket visibility, log exploration, and access to investigation details.

<!-- To add your actual screenshot, upload docs/images/soc1-dashboard.png, then uncomment:
![SOC 1 Dashboard](docs/images/soc1-dashboard.png)
-->

</details>

<details>
<summary><strong>SOC 2 Dashboard</strong></summary>

<br>

Assigned cases, detailed evidence, investigation notes, AI review, and permitted response workflows.

<!-- Upload the actual screenshot and uncomment:
![SOC 2 Dashboard](docs/images/soc2-dashboard.png)
-->

</details>

<details>
<summary><strong>SOC Manager Dashboard</strong></summary>

<br>

Operational oversight, incident assignment, escalations, account administration, and SLA monitoring.

<!-- Upload the actual screenshot and uncomment:
![SOC Manager Dashboard](docs/images/manager-dashboard.png)
-->

</details>

<details>
<summary><strong>AI Investigation &amp; Simulation</strong></summary>

<br>

AI stages, structured reports, recorded evidence, verification status, and the controlled alert-release workflow.

<!-- Upload the actual screenshots and uncomment:
![AI Investigation](docs/images/ai-investigation.png)
![Simulation](docs/images/simulation.png)
-->

</details>

<!-- Optional: add an actual short demo recording after uploading docs/images/socipher-demo.gif.
![SOCipher demonstration](docs/images/socipher-demo.gif)
-->

## Testing and Validation

The Phase II Software Design Document records **6 isolated Node.js unit tests passing on 18 December 2026**. These are historical results, not a live CI status badge or a claim that all integrations have been tested.

| Test scenario | Documented result |
| :--- | :---: |
| Routine severity routing — Low / Medium | ✅ Pass |
| Urgent severity routing — High / Critical | ✅ Pass |
| Preserve existing protected cases | ✅ Pass |
| Retain unverified assessment status | ✅ Pass |
| Investigation deadline exceeded | ✅ Pass |
| Investigation completes within deadline | ✅ Pass |

<details>
<summary><strong>Additional static and isolated validation</strong></summary>

<br>

The separate dashboard/report release check documented:

- 121 JavaScript/CJS/MJS files passed syntax checks.
- 213 static relative JavaScript imports and 320 static view references checked.
- 31 mapped page routes and 13 Docker COPY inputs checked.
- Isolated dashboard chart, role-gated report, and CSV export checks passed.
- Live Docker, PHP, MariaDB, Ollama and browser integration was not executed in that test environment.

These results apply to the inspected release; they do not substitute for testing your current checkout.

</details>

<details>
<summary><strong>Integration validation checklist</strong></summary>

<br>

The following cases were pending live integration testing in the documented test run.

- [ ] Pending-account sign-in and approval enforcement
- [ ] Urgent alert processing and SOC 2 handoff with SLA preserved
- [ ] Manager and analyst account permissions
- [ ] Pinecone historical memory retrieval with configured services
- [ ] Authorized dashboard refresh and frontend state synchronization

Docker, PHP, database, Ollama, Pinecone, and browser integration should be verified in the actual deployment environment.

</details>

## Security and Responsible Use

- Role-specific access and account approval help enforce separation of responsibilities.
- AI findings require appropriate verification and human oversight.
- Case history, original severity, and SLA deadlines support accountable investigation workflows.
- Keep sensitive data and private credentials outside public repositories.
- Use the security simulation only within its intended controlled lab environment.

To report a security issue with the project, use a private communication channel with the project team. Avoid including secrets or sensitive records in public issues.

## Project Team

**Software Engineering — Fall 2026**

| Team member | Project area |
| :--- | :--- |
| Ali | SOC 1 workflow and alert-monitoring features |
| Youssef | SOC 2, AI investigation, simulation and Docker integration |
| Malak | SOC 2, AI investigation, simulation and Docker integration |
| Abdelrahman | SOC Manager workflows and oversight |
| Ahmed | SOC Manager workflows and oversight |

The allocation summarizes the team's Phase I and Phase II responsibilities at a high level.

## Documentation

The project is supported by a Software Requirements Specification (SRS), a Phase II Software Design Document (SDD), workflow diagrams, data-design diagrams, and testing documentation.

<!-- Add relative links when the team's final documents have been uploaded, for example:
- [Software Requirements Specification](docs/SRS.pdf)
- [Software Design Document](docs/SDD.pdf)
- [System and Class Diagrams](docs/UML.pdf)
- [Test Report](docs/Test-Report.pdf)
-->

---

<div align="center">

**SOCipher** · Monitor. Investigate. Respond.

Built for evidence-driven SOC operations and controlled security training.

[↑ Back to top](#socipher)

</div>
