# Maptelli

**Advanced Geospatial Intelligence Platform for Property Analysis and Territory Management**

Maptelli is a comprehensive geospatial intelligence platform that empowers real estate professionals, analysts, and businesses to make data-driven decisions through advanced mapping capabilities, property analytics, and territory management tools.

## 🌟 Features

- **Interactive Mapping**: Advanced map interface with multiple layer support
- **Property Analytics**: Comprehensive property data analysis and visualization
- **Territory Management**: Draw, edit, and manage custom territories
- **Google Ads Integration**: Sync audiences and territory data with Google Ads campaigns
- **Saved Searches**: Save and manage complex property search criteria
- **Real-time Data**: Live property data updates and market insights
- **Scalable Architecture**: Built with modern technologies for enterprise scalability

## 🏗️ Architecture

Maptelli follows a modern microservices architecture:

- **Frontend**: Next.js 15+ with TypeScript, React 19, and Tailwind CSS
- **Backend**: Python FastAPI with async/await patterns
- **Database**: PostgreSQL with SQLAlchemy ORM
- **Maps**: NextBillion.ai for scalable mapping solutions
- **Authentication**: Secure JWT-based authentication
- **Deployment**: Docker containerization with Terraform infrastructure

## 🚀 Quick Start

### Prerequisites

- Node.js 18+ and npm
- Python 3.9+
- PostgreSQL 14+
- Docker and Docker Compose

### Frontend Setup

```bash
cd Maptelli/frontend
npm install
npm run dev
```

### Backend Setup

```bash
cd Maptelli/backend
pip install -r requirements.txt
python app/main.py
```

### Full Stack with Docker

```bash
docker-compose up -d
```

## 📁 Project Structure

```
Maptelli/
├── frontend/           # Next.js React application
├── backend/            # Python FastAPI backend
├── infrastructure/     # Terraform and deployment configs
├── docs/              # Documentation and integration guides
├── products/          # Product specifications
└── concepts/          # Core platform concepts
```

## 🔧 Configuration

Environment variables needed:

- `DATABASE_URL`: PostgreSQL connection string
- `NEXTBILLION_API_KEY`: NextBillion.ai API key
- `GOOGLE_ADS_CLIENT_ID`: Google Ads API credentials
- `REDIS_URL`: Redis cache connection

## 📖 Documentation

- [Development Plan](Maptelli/DEVELOPMENT_PLAN.md)
- [Architecture Overview](Maptelli/architecture.mdx)
- [API Reference](Maptelli/api-reference/)
- [Integration Guides](Maptelli/docs/integration/)

## 🛠️ Development

### Running Tests

```bash
# Frontend
cd frontend && npm test

# Backend
cd backend && python -m pytest
```

### Building for Production

```bash
# Frontend
cd frontend && npm run build

# Backend
cd backend && pip install -r requirements.txt
```

## 🌐 Products

Maptelli supports multiple specialized products:

- **GeoScope**: General geospatial analysis
- **DriveWay Pro**: Automotive territory optimization
- **HomeScope**: Residential property insights
- **SolarFit**: Solar installation site analysis
- **StormShield**: Weather risk assessment
- **And more...**

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🔗 Links

- [GitHub Repository](https://github.com/toobutta/maptelli)
- [Documentation](https://maptelli.com/docs)
- [API Reference](https://api.maptelli.com/docs)

## 📧 Contact

For questions and support, reach out to [andrew@maptelli.com](mailto:andrew@maptelli.com)

---

**Built with ❤️ for the geospatial intelligence community**