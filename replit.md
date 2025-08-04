# Overview

This is a multi-blockchain wallet auto-transfer application supporting both Monad and Somnia testnets. Built with a modern full-stack architecture, the system creates two cryptocurrency wallets (Wallet A and Wallet B) and enables automated transfers between them at configurable intervals. It provides a professional dashboard with dynamic network switching, real-time balance monitoring, transaction history, and comprehensive security features for private key management.

# User Preferences

Preferred communication style: Simple, everyday language.
Minimum transfer interval: 0.2 seconds (200ms)
Default network: User switches between Monad and Somnia testnets as needed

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

# Recent Changes (August 2025)

## Complete Telegram Notification Enhancement (Latest - August 3, 2025)
- **Enhanced Telegram Notifications**: Fixed notification system to show real blockchain transaction hashes instead of internal database UUIDs
- **Added Explorer Links**: Telegram notifications now include clickable links to blockchain explorers (Monad/Somnia specific)
- **Wallet Address Display**: Added shortened wallet addresses for transaction verification in notifications
- **Transaction Timing**: Added real-time transaction speed information in Telegram notifications
- **Network-Specific Formatting**: Different explorer URLs and currency labels based on active network

## Emergency Stop and Resume System (August 3, 2025)
- **Added Resume Functionality**: Implemented complete resume system for users who used emergency stop
- **Frontend Resume Button**: Added resume button in SecuritySettings component that appears when emergency stopped
- **Enhanced Resume Endpoint**: Resume endpoint now automatically restarts transfers if auto-transfer is enabled
- **Emergency Controls UI**: Professional emergency stop and resume buttons with proper state management

## Database and Infrastructure Fixes
- **Fixed DATABASE_URL Issue**: Resolved PostgreSQL connection issue by properly creating database instance

## Ultra-Fast Performance & Smart Calculations (August 4, 2025) 
- **Animated Transaction Status Indicators**: Added animated status indicators with pulse effects for pending transactions, bounce animations for successful transactions, and shake animations for failed transactions
- **Transaction Numbering**: Implemented sequential transaction numbering with padded 3-digit display (#001, #002, etc.)
- **Improved Animation System**: Added custom shake animation to Tailwind config and enhanced hover effects on transaction cards
- **Enhanced Private Key Security**: 
  - Upgraded encryption to use PBKDF2 with 10,000 iterations instead of simple SHA256
  - Added multi-factor key derivation using user agent, screen resolution, and timezone
  - Implemented auto-logout after 30 minutes of inactivity with secure memory clearing
  - Added session-based activity tracking for enhanced security
- **Ultra-Fast Performance Optimization**: 
  - Implemented intelligent caching system with 1.2-second cache duration for balance queries
  - Added parallel API calls for simultaneous balance checks (Promise.all)
  - Enhanced UI refresh rates: 1-second status updates, 2-second balance updates, 1-second transaction updates
  - Smart remaining transaction calculations using both wallet balances for accurate estimations
  - Memory-efficient cache cleanup system with automatic old entry removal
  - Network switching automatically clears cache for accuracy
- **Enhanced Telegram Notifications**: 
  - Ultra-fast process.nextTick() for instant fire-and-forget delivery
  - Transaction numbering (#001, #002, etc.) with smart balance calculations
  - Real-time wallet balance display and remaining transaction counts
  - Smart dual-wallet calculation (A→B + B→A remaining transfers)
  - Enhanced error handling with non-critical notification failures
- **Fixed Duplicate User Creation**: Enhanced all user creation endpoints with proper race condition handling
- **Database Schema Push**: Successfully migrated all tables to PostgreSQL using Drizzle ORM
- **Removed Duplicate Key Violations**: Added comprehensive error handling for concurrent user creation attempts
- **Enhanced Form Validation**: Added comprehensive client-side validation for transfer amounts and intervals
  - Transfer amount validation: 0.001 minimum (gas fees), 1000 maximum (safety)
  - Interval validation: 0.2 second minimum, 86400 second maximum (24 hours)
  - Real-time error feedback with descriptive messages
- **Smart Calculation Improvements**: Enhanced remaining transaction calculations using both wallets
  - Calculates A→B and B→A possible transfers separately  
  - Provides total remaining count for better user insight
  - Accounts for gas fees (0.001 minimum balance) in all calculations
- **Comprehensive Remaining Transaction Analysis**: Added RemainingTransactionsDisplay component
  - Multi-factor calculation: wallet balances + gas fees + transfer amount + minimum transfer (0.00001)
  - Individual wallet analysis showing remaining transactions per direction (A→B, B→A)
  - Total calculation with 5% safety margin to prevent transaction failures
  - Real-time calculation breakdown showing cost per transaction formula
  - Visual display with tooltips explaining all calculation factors
  - Enhanced transfer cost validation ensuring minimum transfer requirements are met
- **Memory Management**: Auto-cleanup of balance cache entries to prevent memory leaks
- **Fixed Interval Precision**: Changed intervalSeconds from integer to decimal (precision 10, scale 2) to support 0.2-second intervals
- **Updated Default Intervals**: Changed default transfer interval from 1 second to 0.2 seconds as requested

## Network Synchronization Enhancements
- **Added Network Switching API**: New `/api/blockchain/switch-network` endpoint for proper frontend-backend synchronization
- **Enhanced Balance Updates**: Improved wallet balance refresh mechanism with network connection verification
- **Fixed Network State Consistency**: Resolved critical bug where walletService network state was not synchronized with database
- **Chain ID Synchronization**: Added automatic chainId updates when switching networks to prevent inconsistencies

## Error Handling and Validation Improvements
- **Enhanced Private Key Validation**: Improved validation with specific error messages and format checking
- **Wallet Creation Validation**: Added duplicate address detection and comprehensive error reporting
- **RPC Connection Reliability**: Enhanced network connectivity checks with proper timeout handling
- **LSP Diagnostics Clean**: Resolved all syntax errors and type issues in the codebase

## Transfer System Enhancements  
- Reduced minimum transfer interval to 0.2 seconds (200ms) as requested
- Enhanced transfer service to support sub-second intervals using setTimeout for <1000ms
- Fixed balance refresh mechanism to update wallets on current network
- Added comprehensive balance refresh API endpoint

## User Experience Improvements
- Added copy-to-clipboard functionality for wallet addresses
- Enhanced wallet status display with network-specific currency labels
- Improved balance refresh with proper API endpoint routing
- Added visual feedback for address copying and balance updates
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