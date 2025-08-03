# Overview

This is a multi-blockchain wallet auto-transfer application supporting both Monad and Somnia testnets. Built with a modern full-stack architecture, the system creates two cryptocurrency wallets (Wallet A and Wallet B) and enables automated transfers between them at configurable intervals. It provides a professional dashboard with dynamic network switching, real-time balance monitoring, transaction history, and comprehensive security features for private key management.

# User Preferences

Preferred communication style: Simple, everyday language.

# System Architecture

## Frontend Architecture
- **Framework**: React 18 with TypeScript and Vite for development
- **UI Library**: Shadcn/ui components built on Radix UI primitives
- **Styling**: Tailwind CSS with custom CSS variables for theming
- **State Management**: TanStack Query (React Query) for server state management
- **Routing**: Wouter for lightweight client-side routing
- **Forms**: React Hook Form with Zod validation via @hookform/resolvers

## Backend Architecture
- **Runtime**: Node.js with Express.js REST API
- **Language**: TypeScript with ESM modules
- **Database**: PostgreSQL with Drizzle ORM for type-safe database operations
- **Schema**: Shared TypeScript schemas between client and server using Drizzle-Zod
- **Session Management**: Express sessions with PostgreSQL store
- **Build System**: ESBuild for production bundling

## Data Storage Solutions
- **Primary Database**: PostgreSQL via Neon Database serverless connection
- **ORM**: Drizzle ORM with schema-first approach
- **Tables**: 
  - `wallets` - Store wallet addresses, encrypted private keys, and balances
  - `transactions` - Track all transfer attempts with status and metadata
  - `transfer_config` - Configuration for automated transfers
  - `system_logs` - Application logs and events
- **Migrations**: Managed through Drizzle Kit

## Authentication and Authorization
- **Private Key Encryption**: Server-side AES encryption with environment-based keys
- **Client-side Security**: Additional encryption layer for temporary storage using CryptoJS
- **Session Management**: No traditional user authentication - security focused on private key protection

## Multi-Blockchain Integration
- **Supported Networks**: 
  - Monad Testnet (Chain ID: 10143, Currency: MON, Explorer: https://testnet.monadexplorer.com)
  - Somnia Testnet (Chain ID: 50312, Currency: STT, Explorer: https://shannon-explorer.somnia.network)
- **Network Switching**: Dynamic network switching with professional UI components
- **Wallet Generation**: Cryptographically secure wallet creation for both networks
- **Transaction Processing**: Automated and manual transfer capabilities with gas estimation per network
- **Balance Monitoring**: Real-time balance checking and updates across both blockchains
- **RPC Failover**: Multiple RPC endpoints per network for enhanced reliability

## Key Design Patterns
- **Shared Schema**: Single source of truth for data models between client and server
- **Service Layer**: Separated business logic (WalletService, TransferService)
- **Repository Pattern**: Storage abstraction with in-memory fallback
- **Component Composition**: Modular React components with clear separation of concerns
- **Error Boundaries**: Comprehensive error handling and user feedback

## Security Architecture
- **Multi-layer Encryption**: Server-side + client-side encryption for private keys
- **Emergency Controls**: Emergency stop functionality for automated transfers
- **Secure Storage**: Encrypted local storage with session-based keys
- **Input Validation**: Zod schemas for runtime type checking and validation

# External Dependencies

## Database Services
- **Neon Database**: Serverless PostgreSQL hosting
- **Connection**: @neondatabase/serverless for optimized serverless connections

## Blockchain Services
- **Monad RPC**: Custom RPC endpoint for Monad blockchain interaction
- **Ethers.js**: Ethereum-compatible library for blockchain operations

## Development Tools
- **Replit Integration**: @replit/vite-plugin-cartographer and runtime error modal
- **Build Tools**: Vite for development, ESBuild for production
- **Type Checking**: TypeScript with strict mode enabled

## UI Framework Dependencies
- **Radix UI**: Complete set of accessible UI primitives
- **Tailwind CSS**: Utility-first CSS framework
- **Lucide React**: Icon library for consistent iconography

## Utility Libraries
- **Date Handling**: date-fns for date manipulation
- **Crypto Operations**: crypto-js for client-side encryption
- **Validation**: Zod for schema validation
- **HTTP Client**: Native fetch with custom wrapper functions
- **Scheduling**: node-cron for automated transfer intervals