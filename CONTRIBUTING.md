# Contributing to Shopee Scraper Chrome Extension

Thank you for considering contributing to this project! This document provides guidelines and instructions for contributing.

## How to Contribute

### Reporting Bugs

If you find a bug, please create an issue with:
- Clear title and description
- Steps to reproduce
- Expected vs actual behavior
- Screenshots (if applicable)
- Browser version and OS
- Shopee region/domain where issue occurs

### Suggesting Features

Feature suggestions are welcome! Please:
- Check if the feature is already requested
- Provide a clear use case
- Explain the expected behavior
- Consider implementation complexity

### Pull Requests

1. **Fork the Repository**
   ```bash
   git clone https://github.com/yourusername/shopee-scraper-extension.git
   cd shopee-scraper-extension
   ```

2. **Create a Branch**
   ```bash
   git checkout -b feature/your-feature-name
   # or
   git checkout -b fix/bug-description
   ```

3. **Make Your Changes**
   - Follow the code style guidelines
   - Write clear commit messages
   - Test your changes thoroughly

4. **Commit Your Changes**
   ```bash
   git add .
   git commit -m "feat: add new feature description"
   # or
   git commit -m "fix: resolve issue description"
   ```

5. **Push to Your Fork**
   ```bash
   git push origin feature/your-feature-name
   ```

6. **Create a Pull Request**
   - Provide a clear description
   - Reference related issues
   - Include screenshots if UI changes

## Commit Message Convention

We follow the Conventional Commits specification:

- `feat:` - New feature
- `fix:` - Bug fix
- `docs:` - Documentation changes
- `style:` - Code style changes (formatting, etc.)
- `refactor:` - Code refactoring
- `test:` - Adding or updating tests
- `chore:` - Maintenance tasks

Examples:
```
feat: add batch export functionality
fix: resolve authentication token refresh issue
docs: update Google Sheets API setup guide
style: format popup styles
refactor: improve content script selectors
```

## Code Style

### JavaScript

- Use ES6+ features
- Use `const` and `let` instead of `var`
- Prefer arrow functions for callbacks
- Use async/await for asynchronous code
- Use template literals for string interpolation
- Add JSDoc comments for complex functions

Example:
```javascript
/**
 * Extract product data from Shopee page
 * @returns {Object} Product data object
 */
async function extractProductData() {
  const title = document.querySelector('.product-title')?.textContent;
  return {
    title: title?.trim() || '',
    timestamp: new Date().toISOString(),
  };
}
```

### CSS

- Use CSS custom properties for theming
- Follow BEM-like naming convention
- Mobile-first approach
- Group related properties

Example:
```css
.button {
  padding: 10px 20px;
  border-radius: 6px;
  background: var(--primary-color);
}

.button--disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.button__icon {
  margin-right: 8px;
}
```

### File Organization

- Keep files focused and single-purpose
- Use meaningful file names
- Group related functionality
- Export functions explicitly

## Testing Guidelines

### Before Submitting

Test your changes:
- [ ] Load extension in Chrome
- [ ] Test on multiple Shopee regions
- [ ] Test authentication flow
- [ ] Test data extraction
- [ ] Test Google Sheets export
- [ ] Check console for errors
- [ ] Verify UI responsiveness

### Test Cases

When adding features, consider:
- Normal use cases
- Edge cases
- Error scenarios
- Different Shopee page types
- Various data formats

## Development Setup

1. Install dependencies:
   ```bash
   npm install
   ```

2. Configure Google Sheets API (see `GOOGLE_SHEETS_SETUP.md`)

3. Start development:
   ```bash
   npm run dev
   ```

4. Load extension in Chrome:
   - Open `chrome://extensions/`
   - Enable Developer mode
   - Load unpacked from `dist/`

## Documentation

When contributing, please:
- Update README if adding features
- Add JSDoc comments for functions
- Update CHANGELOG.md
- Create/update relevant documentation files

## Code Review Process

Pull requests will be reviewed for:
- Code quality and style
- Functionality and correctness
- Test coverage
- Documentation
- Performance implications
- Security considerations

## Questions?

If you have questions:
- Check existing documentation
- Search closed issues
- Create a new issue for discussion

## License

By contributing, you agree that your contributions will be licensed under the MIT License.

## Recognition

Contributors will be recognized in:
- README.md (Contributors section)
- Release notes
- CHANGELOG.md

Thank you for contributing! 🎉
