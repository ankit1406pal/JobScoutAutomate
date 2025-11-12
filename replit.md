# Overview

This is a Mastra-based agent automation system built on Replit. Mastra is a TypeScript framework for building AI-powered applications with agents, tools, and workflows. The project demonstrates how to build durable, event-driven automations using Mastra's agent networks, workflow orchestration, and integration capabilities.

The system is designed to run automated tasks through time-based triggers (cron jobs) or webhook triggers (Slack, Telegram, etc.), with built-in durability through Inngest for production deployments on Replit's infrastructure.

# User Preferences

Preferred communication style: Simple, everyday language.

# System Architecture

## Core Framework: Mastra

The application is built on **Mastra** (v0.20.0), an all-in-one TypeScript framework for AI applications. Key architectural decisions:

- **Language Models**: Uses OpenAI GPT models through Mastra's unified model router, which supports 47+ providers and 800+ models
- **Agent Architecture**: Supports both single agents and agent networks where a routing agent delegates to specialized sub-agents
- **Workflow Engine**: Graph-based workflow orchestration for deterministic multi-step processes
- **Memory System**: Three-tier memory (working memory, conversation history, semantic recall) with pluggable storage backends

## Agent & Workflow Execution

### Agents vs Workflows
- **Agents**: For open-ended tasks requiring LLM reasoning, tool usage, and iteration
- **Workflows**: For clearly-defined sequences with explicit control flow and data transformation
- **Agent Networks**: Top-level routing agent that delegates to multiple agents/workflows/tools based on task analysis

### Execution Model
- **Development**: Uses `mastra dev` command with hot reload via Mastra Playground UI
- **Production**: Workflows wrapped with Inngest for durable execution with automatic retries and state persistence
- **Triggers**: Time-based (cron) or webhook-based (Slack, Telegram, Linear, etc.)

## Memory & State Management

### Storage Adapters
- **LibSQL**: Default local/embedded database for development
- **PostgreSQL**: Production-ready with pgvector extension for semantic search
- **Upstash**: Redis and Vector for serverless deployments

### Memory Scoping
- **Thread-scoped**: Isolated per conversation (default)
- **Resource-scoped**: Persists across all threads for same user/entity
- **Working Memory**: Structured persistent state using Zod schemas or Markdown templates

### Semantic Recall
- Uses vector embeddings for RAG-based message retrieval
- Configurable context windows and retrieval strategies
- Automatic message embedding on insert

## Durability Layer: Inngest

### Why Inngest
- Provides durable execution without managing infrastructure
- Step-level memoization: completed steps skip on retry/resume
- Real-time monitoring via Inngest dashboard
- Publish-subscribe system for workflow orchestration

### Integration Pattern
Custom code in `src/mastra/inngest/` wraps Mastra workflows as Inngest functions:
- `inngest.ts`: Inngest client initialization
- `inngestServe`: Registers Mastra workflows with Inngest
- `registerCronWorkflow`: Schedules time-based workflow triggers
- `registerApiRoute`: Creates webhook endpoints for external triggers

### Development vs Production
- **Development**: `isDev: true`, runs locally with hot reload
- **Production**: Deployed to Replit with persistent event log and automatic retries

## Streaming & Real-time Updates

### Streaming Support
- **AI SDK v4 (Legacy)**: `.generateLegacy()` and `.streamLegacy()` - required for Replit Playground UI compatibility
- **AI SDK v5**: `.generate()` and `.stream()` - modern streaming API with better type safety
- **Tool Streaming**: Tools can emit incremental results via `writer` argument
- **Workflow Streaming**: Steps can stream progress updates using `streamVNext`

### Event Types
Streams emit granular events: `start`, `step-start`, `text-delta`, `tool-call`, `tool-result`, `step-finish`, `finish`

Network streams add: `routing-agent-start`, `agent-execution-event-*`, `workflow-execution-event-*`

## Tool System

### Tool Definition
Tools extend agent capabilities beyond text generation:
- Defined with `createTool` from `@mastra/core/tools`
- Input/output schemas using Zod for type safety
- Execute function for custom logic (API calls, database queries, code execution)
- Description helps agents understand when to use the tool

### Tool Integration
- Added to agents via `tools` parameter
- Can be called from workflow steps using `mastra.getAgent()`
- Support abort signals for cancellation
- Compatible with Vercel AI SDK tool format

## Error Handling & Retries

### Retry Configuration
- **Workflow-level**: Default retry policy for all steps via `retryConfig`
- **Step-level**: Override with `retries` parameter on individual steps
- Configurable attempts and delay between retries
- Handles transient failures (network issues, rate limits, service unavailability)

### Suspend & Resume
- Workflows can pause at any step with `suspend()`
- State persisted as snapshot in storage
- Resume from exact point with `resume()`
- Use cases: human approval, waiting for external resources, rate limiting

## Webhook Triggers

### Trigger Pattern
Located in `src/triggers/`, each connector follows consistent pattern:
1. Define webhook payload types (TypeScript interfaces)
2. Create registration function with `registerApiRoute`
3. Process webhook, extract relevant data
4. Pass to handler function with full payload
5. Handler decides what to do with the data

### Supported Connectors
- **Slack**: Message channels with real-time conversation handling
- **Telegram**: Bot messages with username/text extraction
- **Example Linear**: Template for adding new connector webhooks

### Registration
Triggers registered in `src/mastra/index.ts` alongside agents and workflows

## Logging & Observability

### Logger Implementation
Custom `ProductionPinoLogger` extends `MastraLogger`:
- Structured JSON logging with Pino
- Configurable log levels (DEBUG, INFO, WARN, ERROR)
- ISO timestamp formatting
- No base metadata to reduce noise

### Development UI
- **Mastra Playground**: Built-in UI for testing agents/workflows
- **Workflow Graph View**: Visual inspection of workflow nodes and execution paths
- **Agent Testing Pane**: Interactive chat interface (user-only, agent cannot interact)
- **Hot Reload**: SSE-based automatic refresh on code changes

## Data Flow Architecture

### Input Data Mapping
Workflows use `.map()` to transform data between steps:
- Access previous step output via `inputData`
- Access any step result via `getStepResult(stepId)`
- Access runtime context for dynamic configuration
- Transform schemas to match next step's requirements

### Runtime Context
`RuntimeContext` provides request-specific configuration:
- User tier/attributes for conditional logic
- Dynamic model selection
- Storage backend switching
- Passed to agents, tools, workflows via `runtimeContext` parameter

### Control Flow
- **Sequential**: `.then()` for step-by-step execution
- **Parallel**: `.parallel([])` for concurrent execution
- **Conditional**: `.when()` for branching based on predicates
- **Loops**: `.dountil()` for repeated execution until condition met

# External Dependencies

## AI & Model Providers

- **@ai-sdk/openai** (v1.3.24): Primary LLM provider integration
- **@openrouter/ai-sdk-provider** (v0.4.6): Multi-model gateway access
- **ai** (v4.3.16): Vercel AI SDK for streaming and tool integration
- **googleapis** (v166.0.0): Google API access for potential integrations

## Mastra Ecosystem

- **@mastra/core** (v0.20.0): Main framework with agents, workflows, tools
- **@mastra/inngest** (v0.16.0): Inngest integration for durability
- **@mastra/memory** (v0.15.5): Memory system with conversation history and semantic recall
- **@mastra/libsql** (v0.15.1): LibSQL storage adapter (local/embedded database)
- **@mastra/pg** (v0.17.1): PostgreSQL storage adapter with pgvector
- **@mastra/loggers** (v0.10.15): Logging utilities
- **@mastra/mcp** (v0.13.3): Model Context Protocol support

## Event Processing & Durability

- **inngest** (v3.40.2): Event-driven workflow execution platform
- **@inngest/realtime** (v0.3.1): Real-time event streaming for development
- **inngest-cli** (v1.11.5): CLI tools for Inngest management

## Third-Party Integrations

- **@slack/web-api** (v7.9.3): Slack API client for webhook triggers
- **exa-js** (v1.8.17): Web search API integration
- **@types/pg** (v8.15.5): PostgreSQL type definitions

## Utilities & Infrastructure

- **zod** (v3.25.76): Schema validation for inputs/outputs
- **pino** (v9.9.4): High-performance JSON logger
- **dotenv** (v17.2.0): Environment variable management
- **tsx** (v4.20.3): TypeScript execution for development
- **typescript** (v5.9.3): Type system and compilation

## Development Tools

- **mastra** (v0.14.0): Mastra CLI for scaffolding and development
- **prettier** (v3.6.2): Code formatting
- **ts-node** (v10.9.1): TypeScript execution for scripts
- **@types/node** (v24.6.2): Node.js type definitions

## Database Considerations

The application uses storage adapters that are database-agnostic. While LibSQL is the default for development, production deployments can use:
- PostgreSQL (with pgvector extension recommended for semantic search)
- Upstash Redis (for serverless deployments)
- Any storage backend implementing the Mastra storage interface

Note: The code agent may add PostgreSQL or other databases later based on production requirements.