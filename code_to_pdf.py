#!/usr/bin/env python3
"""
Code to PDF Converter
Converts all code files in the unify-frontend project to a formatted PDF document.
"""

import os
import sys
from pathlib import Path
from datetime import datetime
import argparse

try:
    from reportlab.lib import colors
    from reportlab.lib.pagesizes import letter, A4
    from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
    from reportlab.lib.units import inch
    from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, PageBreak, Table, TableStyle
    from reportlab.platypus.tableofcontents import TableOfContents
    from reportlab.pdfgen import canvas
    from reportlab.lib.enums import TA_LEFT, TA_CENTER
    from reportlab.platypus import KeepTogether
    from pygments import highlight
    from pygments.lexers import get_lexer_for_filename, get_lexer_by_name
    from pygments.formatters import get_formatter_by_name
    from pygments.util import ClassNotFound
except ImportError as e:
    print(f"Missing required packages. Please install them:")
    print("pip install reportlab pygments")
    sys.exit(1)


class CodeToPDFConverter:
    def __init__(self, project_path, output_path=None):
        self.project_path = Path(project_path)
        self.output_path = output_path or self.project_path / "project_code.pdf"
        
        # File extensions to include
        self.code_extensions = {
            '.ts', '.tsx', '.js', '.jsx', '.json', '.css', '.scss', '.md',
            '.html', '.xml', '.yml', '.yaml', '.mjs', '.py', '.sh', '.txt',
            '.gitignore', '.eslintrc', '.prettierrc'
        }
        
        # Directories to exclude
        self.exclude_dirs = {
            'node_modules', '.git', '.next', 'dist', 'build', 
            '__pycache__', '.vscode', '.idea', 'coverage'
        }
        
        # Files to exclude
        self.exclude_files = {
            'package-lock.json', 'yarn.lock', 'pnpm-lock.yaml',
            '.DS_Store', 'Thumbs.db', '.env', '.env.local', 
            '.env.development', '.env.production'
        }
        
        self.styles = getSampleStyleSheet()
        self._setup_custom_styles()
        
    def _setup_custom_styles(self):
        """Setup custom paragraph styles"""
        # Title style
        self.title_style = ParagraphStyle(
            'CustomTitle',
            parent=self.styles['Heading1'],
            fontSize=24,
            spaceAfter=30,
            alignment=TA_CENTER,
            textColor=colors.darkblue
        )
        
        # File header style
        self.file_header_style = ParagraphStyle(
            'FileHeader',
            parent=self.styles['Heading2'],
            fontSize=14,
            spaceAfter=10,
            spaceBefore=20,
            textColor=colors.darkred,
            borderWidth=1,
            borderColor=colors.grey,
            borderPadding=5
        )
        
        # Code style
        self.code_style = ParagraphStyle(
            'Code',
            parent=self.styles['Code'],
            fontSize=8,
            fontName='Courier',
            leftIndent=10,
            rightIndent=10,
            spaceAfter=10
        )
        
        # Directory style
        self.directory_style = ParagraphStyle(
            'Directory',
            parent=self.styles['Heading3'],
            fontSize=12,
            spaceAfter=8,
            spaceBefore=15,
            textColor=colors.darkgreen
        )

    def should_include_file(self, file_path):
        """Check if a file should be included in the PDF"""
        file_path = Path(file_path)
        
        # Check if file is in excluded directories
        for part in file_path.parts:
            if part in self.exclude_dirs:
                return False
                
        # Check if file is in excluded files
        if file_path.name in self.exclude_files:
            return False
            
        # Check file extension or specific filenames
        if file_path.suffix.lower() in self.code_extensions:
            return True
            
        # Include specific files without extensions
        if file_path.name in {'.gitignore', 'Dockerfile', 'Makefile', 'README'}:
            return True
            
        return False

    def get_lexer_for_file(self, file_path):
        """Get appropriate pygments lexer for a file"""
        try:
            return get_lexer_for_filename(file_path)
        except ClassNotFound:
            # Fallback based on extension
            ext = Path(file_path).suffix.lower()
            lexer_map = {
                '.tsx': 'typescript',
                '.ts': 'typescript', 
                '.jsx': 'javascript',
                '.js': 'javascript',
                '.mjs': 'javascript',
                '.json': 'json',
                '.css': 'css',
                '.scss': 'scss',
                '.md': 'markdown',
                '.yml': 'yaml',
                '.yaml': 'yaml',
                '.sh': 'bash',
                '.py': 'python'
            }
            
            if ext in lexer_map:
                return get_lexer_by_name(lexer_map[ext])
            else:
                return get_lexer_by_name('text')

    def collect_files(self):
        """Collect all files to be included in the PDF"""
        files = []
        
        for root, dirs, filenames in os.walk(self.project_path):
            # Filter out excluded directories
            dirs[:] = [d for d in dirs if d not in self.exclude_dirs]
            
            for filename in filenames:
                file_path = Path(root) / filename
                if self.should_include_file(file_path):
                    rel_path = file_path.relative_to(self.project_path)
                    files.append(rel_path)
        
        return sorted(files)

    def read_file_content(self, file_path):
        """Read file content with proper encoding handling"""
        try:
            with open(file_path, 'r', encoding='utf-8') as f:
                return f.read()
        except UnicodeDecodeError:
            try:
                with open(file_path, 'r', encoding='latin-1') as f:
                    return f.read()
            except:
                return f"[Error: Could not read file {file_path}]"
        except Exception as e:
            return f"[Error reading file: {str(e)}]"

    def format_code_content(self, content, file_path):
        """Format code content for PDF inclusion"""
        if not content.strip():
            return "<para>[ Empty file ]</para>"
        
        # Escape HTML characters
        content = content.replace('&', '&amp;')
        content = content.replace('<', '&lt;')
        content = content.replace('>', '&gt;')
        
        # Split into lines and format
        lines = content.split('\n')
        formatted_lines = []
        
        for i, line in enumerate(lines, 1):
            # Escape any remaining special characters
            line = line.replace('"', '&quot;')
            line = line.replace("'", '&#39;')
            
            # Add line numbers for readability
            formatted_line = f"{i:3d}: {line}"
            formatted_lines.append(formatted_line)
        
        # Join lines and wrap in proper XML structure
        formatted_content = '\n'.join(formatted_lines)
        return f"<pre>{formatted_content}</pre>"

    def create_table_of_contents(self):
        """Create a table of contents"""
        toc = TableOfContents()
        toc.levelStyles = [
            ParagraphStyle('TOCHeading1', parent=self.styles['Normal'], 
                          fontSize=12, leftIndent=0),
            ParagraphStyle('TOCHeading2', parent=self.styles['Normal'], 
                          fontSize=10, leftIndent=20),
        ]
        return toc

    def generate_pdf(self):
        """Generate the PDF document"""
        print(f"Generating PDF for project: {self.project_path}")
        print(f"Output file: {self.output_path}")
        
        # Collect all files
        files = self.collect_files()
        print(f"Found {len(files)} files to include")
        
        # Create PDF document
        doc = SimpleDocTemplate(
            str(self.output_path),
            pagesize=A4,
            rightMargin=72,
            leftMargin=72,
            topMargin=72,
            bottomMargin=18
        )
        
        story = []
        
        # Title page
        story.append(Paragraph(f"Code Documentation", self.title_style))
        story.append(Spacer(1, 20))
        story.append(Paragraph(f"Project: {self.project_path.name}", self.styles['Heading2']))
        story.append(Spacer(1, 10))
        story.append(Paragraph(f"Generated: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}", 
                              self.styles['Normal']))
        story.append(Spacer(1, 10))
        story.append(Paragraph(f"Total files: {len(files)}", self.styles['Normal']))
        story.append(PageBreak())
        
        # Table of contents
        story.append(Paragraph("Table of Contents", self.styles['Heading1']))
        story.append(Spacer(1, 20))
        
        # Create file list
        toc_data = [['File Path', 'Type']]
        for file_path in files:
            file_type = file_path.suffix or 'No extension'
            toc_data.append([str(file_path), file_type])
        
        toc_table = Table(toc_data, colWidths=[4*inch, 1*inch])
        toc_table.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, 0), colors.grey),
            ('TEXTCOLOR', (0, 0), (-1, 0), colors.whitesmoke),
            ('ALIGN', (0, 0), (-1, -1), 'LEFT'),
            ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
            ('FONTSIZE', (0, 0), (-1, 0), 12),
            ('BOTTOMPADDING', (0, 0), (-1, 0), 12),
            ('BACKGROUND', (0, 1), (-1, -1), colors.beige),
            ('GRID', (0, 0), (-1, -1), 1, colors.black)
        ]))
        
        story.append(toc_table)
        story.append(PageBreak())
        
        # Add files content
        current_dir = ""
        for file_path in files:
            file_dir = str(file_path.parent)
            
            # Add directory header if changed
            if file_dir != current_dir and file_dir != ".":
                current_dir = file_dir
                story.append(Paragraph(f"Directory: {file_dir}", self.directory_style))
                story.append(Spacer(1, 10))
            
            # File header
            story.append(Paragraph(f"File: {file_path}", self.file_header_style))
            story.append(Spacer(1, 5))
            
            # Read and format file content
            full_file_path = self.project_path / file_path
            content = self.read_file_content(full_file_path)
            
            if content:
                # Format content for display
                formatted_content = self.format_code_content(content, file_path)
                story.append(Paragraph(formatted_content, self.code_style))
            else:
                story.append(Paragraph("[ File is empty or could not be read ]", 
                                     self.styles['Italic']))
            
            story.append(Spacer(1, 20))
            
            # Add page break after large files to improve readability
            if len(content) > 2000:  # Arbitrary threshold
                story.append(PageBreak())
        
        # Build PDF
        print("Building PDF document...")
        doc.build(story)
        print(f"PDF generated successfully: {self.output_path}")


def main():
    parser = argparse.ArgumentParser(description='Convert code project to PDF')
    parser.add_argument('project_path', nargs='?', default='.',
                      help='Path to the project directory (default: current directory)')
    parser.add_argument('-o', '--output', help='Output PDF file path')
    parser.add_argument('--exclude-dirs', nargs='*', 
                      help='Additional directories to exclude')
    parser.add_argument('--include-extensions', nargs='*',
                      help='Additional file extensions to include')
    
    args = parser.parse_args()
    
    project_path = Path(args.project_path).resolve()
    
    if not project_path.exists():
        print(f"Error: Project path does not exist: {project_path}")
        sys.exit(1)
        
    if not project_path.is_dir():
        print(f"Error: Project path is not a directory: {project_path}")
        sys.exit(1)
    
    # Create converter
    converter = CodeToPDFConverter(project_path, args.output)
    
    # Add additional exclusions if provided
    if args.exclude_dirs:
        converter.exclude_dirs.update(args.exclude_dirs)
    
    # Add additional extensions if provided    
    if args.include_extensions:
        for ext in args.include_extensions:
            if not ext.startswith('.'):
                ext = '.' + ext
            converter.code_extensions.add(ext.lower())
    
    try:
        converter.generate_pdf()
    except Exception as e:
        print(f"Error generating PDF: {str(e)}")
        import traceback
        traceback.print_exc()
        sys.exit(1)


if __name__ == "__main__":
    main()