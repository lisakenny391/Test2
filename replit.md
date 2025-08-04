# Overview
This project is a multi-blockchain wallet auto-transfer application designed for the Monad and Somnia testnets. It enables automated cryptocurrency transfers between two self-generated wallets (Wallet A and Wallet B) at configurable intervals. The application features a professional dashboard with dynamic network switching, real-time balance monitoring, transaction history, and robust security for private key management. The business vision is to provide a reliable and efficient tool for managing testnet cryptocurrency transfers, with potential for broader market application in automated financial operations.

# User Preferences
Preferred communication style: Simple, everyday language.
Minimum transfer interval: 0.2 seconds (200ms)
Default network: User switches between Monad and Somnia testnets as needed
Security Requirements: Ultra-secure private key storage, NO auto session expiration for ultra-fast access
Performance Requirements: Ultra-fast speed with sub-0.5s responses, maximum performance optimization

# System Architecture

## Frontend Architecture
- **Framework**: React 18 with TypeScript and Vite
- **UI Library**: Shadcn/ui (built on Radix UI)
- **Styling**: Tailwind CSS with custom CSS variables
- **State Management**: TanStack Query (React Query)
- **Routing**: Wouter
- **Forms**: React Hook Form with Zod validation
- **UI/UX Decisions**: Professional dashboard design, dynamic network switching components, real-time status monitoring, visual feedback for actions, responsive design for mobile and cross-device compatibility.

## Backend Architecture
- **Runtime**: Node.js with Express.js REST API
- **Language**: TypeScript with ESM modules
- **Database**: PostgreSQL with Drizzle ORM
- **Schema**: Shared TypeScript schemas between client and server using Drizzle-Zod
- **Session Management**: Express sessions with PostgreSQL store
- **Build System**: ESBuild for production bundling

## Data Storage Solutions
- **Primary Database**: PostgreSQL via Neon Database serverless connection
- **ORM**: Drizzle ORM
- **Tables**: `wallets`, `transactions`, `transfer_config`, `system_logs`
- **Migrations**: Drizzle Kit

## Authentication and Authorization  
- **Ultra-Secure Private Key Encryption**: Military-grade AES-256 encryption with random IV, PBKDF2 with 100,000 iterations, multi-layer salt generation using browser fingerprinting, 512-bit key derivation with SHA-512.
- **Session Management**: NO AUTO-EXPIRATION - Sessions persist indefinitely for ultra-fast access. Enhanced security through private key protection, automatic memory clearing, and secure client-side encryption caching.

## Multi-Blockchain Integration
- **Supported Networks**: Monad Testnet, Somnia Testnet
- **Network Switching**: Dynamic network switching with API synchronization.
- **Wallet Management**: Cryptographically secure wallet creation, real-time balance checking, automated and manual transaction processing with gas estimation.
- **RPC Failover**: Multiple RPC endpoints per network with intelligent load balancing, connection pooling, and circuit breaker patterns for reliability.

## Key Design Patterns
- **Shared Schema**: Single source of truth for data models.
- **Service Layer**: Separated business logic (e.g., WalletService, TransferService).
- **Repository Pattern**: Storage abstraction.
- **Component Composition**: Modular React components.
- **Error Boundaries**: Comprehensive error handling.

## Core Features and Technical Implementations
- **Automated Transfer System**: Configurable transfer intervals (down to 0.1s), precision timing with `setTimeout`, bulk transfer engine for external addresses, rate limiting.
- **External Wallet Transfer System**: Supports single and bulk transfers to any external address with dynamic UI components and real-time validation.
- **Internal Notification System**: Categorized notifications for various transfer types (external, internal A->B, B->A, bulk) with real-time updates and smart labeling.
- **Transaction History & Download**: Numbered transaction system, comprehensive CSV export with detailed metadata, always-available export.
- **Telegram Notifications**: Enhanced notifications with transfer type labels, transaction numbering, explorer links, wallet address display, and ultra-fast delivery.
- **Emergency Stop and Resume**: Functionality to pause and resume automated transfers with dedicated UI controls.
- **Ultra-Fast Performance Optimizations**: Sub-0.5s API responses, 3-second request timeouts, intelligent balance caching (0.5s duration), RPC connection pooling with circuit breaker patterns, batch request optimization (20 concurrent), memory optimization with auto-cleanup, 0.1-second minimum transfer intervals, enhanced query client with limited retries.
- **Ultra-Fast Concurrent Transfer System**: Up to 10 simultaneous transfers with intelligent queue management, enhanced bulk transfers with batched concurrent execution, real-time monitoring dashboard with capacity tracking, and sub-0.5 second response times for all transfer operations.
- **Ultra-Secure Enhancements**: Military-grade multi-layer encryption for private keys, auto-hide private key modals (30s timeout), auto-clear clipboard (30s), emergency controls, ultra-secure storage with browser fingerprinting, robust input validation, enhanced memory clearing with garbage collection.
- **Real-Time Dashboard**: Live status monitoring, performance metrics, transaction analytics, and queue management with 0.5-second refresh intervals.
- **Error Handling**: Enhanced private key and wallet creation validation, improved RPC connection reliability.

# External Dependencies

## Database Services
- **Neon Database**: Serverless PostgreSQL hosting
- **@neondatabase/serverless**: Optimized serverless connections

## Blockchain Services
- **Monad RPC**: Custom RPC endpoint
- **Ethers.js**: Ethereum-compatible library for blockchain operations

## Development Tools
- **Vite**: Development server and build tool
- **ESBuild**: Production bundling
- **TypeScript**: Type checking

## UI Framework Dependencies
- **Radix UI**: Accessible UI primitives
- **Tailwind CSS**: Utility-first CSS framework
- **Lucide React**: Icon library

## Utility Libraries
- **date-fns**: Date manipulation
- **crypto-js**: Client-side encryption
- **Zod**: Schema validation
- **node-cron**: Automated transfer scheduling (if applicable for system tasks)