# Changelog

All notable changes to the Shopee Scraper Chrome Extension will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Planned Features
- Batch processing for multiple products
- Price tracking and alerts
- Export to CSV/JSON formats
- Custom field mapping
- Scheduled scraping
- Data validation
- Multi-sheet support

## [1.0.0] - 2024-01-01

### Added
- Initial project setup with Vite build system
- Chrome Extension Manifest V3 configuration
- Popup UI for extension control
- Content script for Shopee page scraping
- Background service worker for API integration
- Google Sheets API integration with OAuth 2.0
- Support for multiple scraping modes:
  - Current product page
  - Search results
  - Shop products
- Real-time progress tracking
- Authentication management
- Support for 8 Shopee regions:
  - Indonesia (shopee.co.id)
  - Malaysia (shopee.com.my)
  - Singapore (shopee.sg)
  - Philippines (shopee.ph)
  - Vietnam (shopee.vn)
  - Taiwan (shopee.tw)
  - Thailand (shopee.th)
  - Brazil (shopee.com.br)
- Comprehensive documentation:
  - README with usage instructions
  - Google Sheets API setup guide
  - Development guide
  - Environment configuration examples
- Utility functions for data processing
- Modern UI with Shopee-inspired design
- Error handling and retry logic
- Data caching and state management

### Documentation
- Project structure and architecture
- Setup and installation instructions
- Google OAuth configuration guide
- Development workflow and best practices
- API integration documentation
- Troubleshooting guide

### Developer Experience
- Vite for fast development and HMR
- @crxjs/vite-plugin for Chrome Extension support
- Modular code structure
- Utility helpers for common operations
- Configuration management
- Comprehensive code comments

[Unreleased]: https://github.com/yourusername/shopee-scraper-extension/compare/v1.0.0...HEAD
[1.0.0]: https://github.com/yourusername/shopee-scraper-extension/releases/tag/v1.0.0
