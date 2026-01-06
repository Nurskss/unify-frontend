#!/bin/bash

# Code to PDF Generator Script
# This script installs dependencies and generates a PDF of all code files

echo "=== Unify Frontend Code to PDF Generator ==="
echo ""

# Check if Python is available
if ! command -v python3 &> /dev/null; then
    echo "Error: Python 3 is required but not installed."
    exit 1
fi

# Install dependencies
echo "Installing required Python packages..."
pip3 install -r requirements_pdf.txt

echo ""
echo "Generating PDF from code files..."

# Run the Python script
python3 code_to_pdf.py . -o "unify_frontend_codebase.pdf"

if [ $? -eq 0 ]; then
    echo ""
    echo "✅ Success! PDF generated: unify_frontend_codebase.pdf"
    echo ""
    echo "The PDF contains:"
    echo "  - Table of contents with all files"
    echo "  - Organized by directory structure" 
    echo "  - Syntax highlighting and line numbers"
    echo "  - All TypeScript, JavaScript, CSS, JSON, and config files"
    echo ""
else
    echo "❌ Error: PDF generation failed"
    exit 1
fi