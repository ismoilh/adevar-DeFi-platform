# Adevar DeFi Platform

A secure, enterprise-grade DeFi platform built with NestJS for the Solana ecosystem, designed for the Adevar Labs Hackathon.

## 🚀 Features

### Core DeFi Functionality
- **Trading**: Advanced order management with limit and market orders
- **Liquidity Pools**: Add/remove liquidity with automated market maker (AMM) functionality
- **Staking**: Multi-token staking with flexible lock periods and reward calculations
- **Token Management**: Comprehensive token operations and price tracking

### Security-First Architecture
- **Authentication & Authorization**: JWT-based auth with role-based access control
- **Input Validation**: Comprehensive validation using class-validator
- **Rate Limiting**: Multi-tier rate limiting for different endpoint types
- **Security Logging**: Detailed audit trails for all security events
- **Security Auditing**: Automated security checks and vulnerability assessments

### Solana Integration
- **Wallet Management**: Create, manage, and validate Solana wallets
- **Transaction Handling**: Secure transaction processing and confirmation
- **Token Operations**: SPL token support with metadata integration
- **Network Monitoring**: Real-time network status and health checks

### Monitoring & Observability
- **Health Checks**: Comprehensive system health monitoring
- **Security Metrics**: Real-time security event tracking
- **Performance Monitoring**: System performance and resource usage tracking
- **Audit Logging**: Complete audit trail for compliance

## 🏗️ Architecture

```
src/
├── auth/                 # Authentication & Authorization
├── common/              # Shared utilities and services
│   ├── security/        # Security logging and auditing
│   ├── validation/      # Input validation services
│   └── rate-limiting/   # Rate limiting implementation
├── defi/               # DeFi core functionality
│   ├── trading/        # Trading operations
│   ├── liquidity/      # Liquidity pool management
│   └── staking/        # Staking operations
├── solana/             # Solana blockchain integration
├── security/           # Security monitoring and reporting
├── health/             # Health checks and monitoring
└── users/              # User management
```

## 🛠️ Technology Stack

- **Framework**: NestJS 10.x
- **Language**: TypeScript
- **Blockchain**: Solana (Web3.js, SPL Token)
- **Security**: Helmet, Rate Limiting, JWT, bcrypt
- **Validation**: class-validator, class-transformer
- **Documentation**: Swagger/OpenAPI
- **Logging**: Winston
- **Testing**: Jest

## 🚀 Quick Start

### Prerequisites

- Node.js 18+ 
- npm or yarn
- Solana CLI (optional, for local development)

### Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd adevar-defi-platform
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Environment Setup**
   ```bash
   cp env.example .env
   # Edit .env with your configuration
   ```

4. **Start the application**
   ```bash
   # Development
   npm run start:dev
   
   # Production
   npm run build
   npm run start:prod
   ```

### Environment Variables

```env
# Application
NODE_ENV=development
PORT=3000
API_PREFIX=api/v1

# Security
JWT_SECRET=your-super-secret-jwt-key-here
JWT_EXPIRES_IN=24h
BCRYPT_ROUNDS=12

# Rate Limiting
RATE_LIMIT_TTL=60
RATE_LIMIT_LIMIT=100

# Solana
SOLANA_RPC_URL=https://api.mainnet-beta.solana.com
SOLANA_WS_URL=wss://api.mainnet-beta.solana.com
SOLANA_NETWORK=mainnet-beta

# External APIs
COINGECKO_API_URL=https://api.coingecko.com/api/v3
DEXSCREENER_API_URL=https://api.dexscreener.com/latest
```

## 📚 API Documentation

Once the application is running, visit:
- **Swagger UI**: http://localhost:3000/api/docs
- **Health Check**: http://localhost:3000/health

### Key Endpoints

#### Authentication
- `POST /api/v1/auth/register` - User registration
- `POST /api/v1/auth/login` - User login
- `POST /api/v1/auth/logout` - User logout
- `GET /api/v1/auth/profile` - Get user profile

#### DeFi Operations
- `GET /api/v1/defi/protocols` - List DeFi protocols
- `POST /api/v1/defi/positions` - Create DeFi position
- `GET /api/v1/defi/stats` - Get DeFi statistics

#### Trading
- `GET /api/v1/trading/pairs` - Get trading pairs
- `POST /api/v1/trading/orders` - Create trading order
- `GET /api/v1/trading/history` - Get trading history

#### Liquidity
- `GET /api/v1/liquidity/pools` - Get liquidity pools
- `POST /api/v1/liquidity/add` - Add liquidity
- `POST /api/v1/liquidity/remove` - Remove liquidity

#### Staking
- `GET /api/v1/staking/pools` - Get staking pools
- `POST /api/v1/staking/stake` - Stake tokens
- `POST /api/v1/staking/unstake` - Unstake tokens

#### Solana Integration
- `GET /api/v1/solana/balance/:address` - Get SOL balance
- `POST /api/v1/solana/transfer` - Transfer SOL
- `GET /api/v1/solana/tokens/:address` - Get token accounts

#### Security
- `GET /api/v1/security/audit` - Perform security audit
- `GET /api/v1/security/events` - Get security events
- `GET /api/v1/security/metrics` - Get security metrics

## 🔒 Security Features

### Authentication & Authorization
- JWT-based authentication with configurable expiration
- Password hashing using bcrypt with configurable rounds
- Role-based access control (RBAC)
- Session management and logout functionality

### Input Validation
- Comprehensive input validation using class-validator
- Wallet address validation for Solana
- Amount validation with range checks
- Email and password strength validation

### Rate Limiting
- Multi-tier rate limiting (global, per-user, per-endpoint)
- Configurable limits for different operation types
- IP-based and user-based rate limiting
- Automatic rate limit violation logging

### Security Monitoring
- Real-time security event logging
- Suspicious activity detection
- Automated security audits
- Comprehensive audit trails

### Data Protection
- Input sanitization to prevent injection attacks
- Sensitive data redaction in logs
- Secure error handling without information leakage
- CORS and security headers configuration

## 🧪 Testing

```bash
# Unit tests
npm run test

# E2E tests
npm run test:e2e

# Test coverage
npm run test:cov

# Security audit
npm run security:audit
```

## 📊 Monitoring

### Health Checks
- Basic health check: `GET /health`
- Detailed health check: `GET /health/detailed`

### Security Monitoring
- Security events: `GET /api/v1/security/events`
- Security metrics: `GET /api/v1/security/metrics`
- Security audit: `GET /api/v1/security/audit`

### Logging
- Application logs: `logs/app.log`
- Security logs: `logs/security.log`
- Structured JSON logging with Winston

## 🚀 Deployment

### Docker (Recommended)
```bash
# Build image
docker build -t adevar-defi-platform .

# Run container
docker run -p 3000:3000 --env-file .env adevar-defi-platform
```

### Manual Deployment
```bash
# Build application
npm run build

# Start production server
npm run start:prod
```

## 🔧 Development

### Code Quality
```bash
# Linting
npm run lint

# Formatting
npm run format

# Type checking
npm run build
```

### Security Scanning
```bash
# Run security audit
npm run security:audit

# Run security scan
npm run security:scan
```

## 📈 Performance

- **Rate Limiting**: Prevents abuse and ensures fair usage
- **Caching**: In-memory caching for frequently accessed data
- **Compression**: Gzip compression for API responses
- **Connection Pooling**: Efficient database connection management
- **Async Operations**: Non-blocking I/O operations

## 🛡️ Security Considerations

### Production Checklist
- [ ] Change default JWT secret
- [ ] Configure proper CORS origins
- [ ] Set up proper logging aggregation
- [ ] Configure rate limiting appropriately
- [ ] Enable HTTPS/TLS
- [ ] Set up monitoring and alerting
- [ ] Regular security audits
- [ ] Keep dependencies updated

### Security Best Practices
- Never log sensitive information
- Use environment variables for secrets
- Implement proper error handling
- Regular security audits
- Monitor for suspicious activity
- Keep dependencies updated

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests for new functionality
5. Run the test suite
6. Submit a pull request

## 📄 License

This project is licensed under the MIT License - see the LICENSE file for details.

## 🏆 Hackathon Submission

This project was built for the Adevar Labs Hackathon as part of the Solana Colosseum "Cypherpunk" Hackathon. It demonstrates:

- **Security-First Design**: Comprehensive security measures throughout
- **Technical Complexity**: Advanced DeFi operations and Solana integration
- **Innovation**: Modern architecture with enterprise-grade features
- **Documentation**: Complete technical documentation
- **Team Experience**: Professional development practices

### Submission Requirements Met
- ✅ Project Link: [GitHub Repository]
- ✅ Code Repository: Public GitHub repository
- ✅ Documentation: Complete technical documentation
- ✅ Project Description: Comprehensive DeFi platform
- ✅ Security Statement: Security-first architecture with audit capabilities
- ✅ Funding & Pitch Deck: Professional presentation materials

## 📞 Support

For questions or support, please contact:
- Email: support@adevarlabs.com
- GitHub Issues: [Repository Issues]
- Documentation: [Project Documentation]

---

**Built with ❤️ for the Adevar Labs Hackathon**
