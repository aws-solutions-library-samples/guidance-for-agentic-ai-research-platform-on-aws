#!/usr/bin/env python3
"""
Convert all files in the data/ directory to Markdown using MarkItDown.
Maintains the same directory structure and file names in md_data/.
"""

import os
from pathlib import Path

from markitdown import MarkItDown


def convert_files_to_markdown(
    source_dir: str = "data", output_dir: str = "md_data", verbose: bool = True
):
    """
    Convert all files from source_dir to markdown and save to output_dir.

    Args:
        source_dir: Source directory containing files to convert
        output_dir: Output directory for markdown files
        verbose: Print progress messages
    """
    # Initialize MarkItDown
    md_converter = MarkItDown()

    # Get absolute paths
    source_path = Path(source_dir).resolve()
    output_path = Path(output_dir).resolve()

    if not source_path.exists():
        print(f"Error: Source directory '{source_dir}' does not exist")
        return

    # Create output directory if it doesn't exist
    output_path.mkdir(parents=True, exist_ok=True)

    # Track statistics
    total_files = 0
    converted_files = 0
    failed_files = []
    skipped_files = []

    # Walk through all files in source directory
    for root, dirs, files in os.walk(source_path):
        for filename in files:
            # Skip temporary files and hidden files
            if filename.startswith("~$") or filename.startswith("."):
                if verbose:
                    print(f"⏭️  Skipping: {filename}")
                skipped_files.append(filename)
                continue

            total_files += 1
            source_file = Path(root) / filename

            # Calculate relative path to maintain directory structure
            relative_path = source_file.relative_to(source_path)

            # Create output file path with .md extension
            output_file = output_path / relative_path.with_suffix(".md")

            # Create output subdirectories if needed
            output_file.parent.mkdir(parents=True, exist_ok=True)

            try:
                if verbose:
                    print(f"🔄 Converting: {relative_path}")

                # Convert file to markdown
                result = md_converter.convert(str(source_file))

                # Write markdown content to output file
                with open(output_file, "w", encoding="utf-8") as f:
                    f.write(result.text_content)

                converted_files += 1
                if verbose:
                    print(f"✅ Saved to: {output_file.relative_to(output_path)}")

            except Exception as e:
                if verbose:
                    print(f"❌ Failed to convert {relative_path}: {str(e)}")
                failed_files.append((str(relative_path), str(e)))

    # Print summary
    print("\n" + "=" * 60)
    print("CONVERSION SUMMARY")
    print("=" * 60)
    print(f"Total files found: {total_files}")
    print(f"Successfully converted: {converted_files}")
    print(f"Skipped (temp/hidden): {len(skipped_files)}")
    print(f"Failed: {len(failed_files)}")

    if failed_files:
        print("\n⚠️  Failed conversions:")
        for file, error in failed_files:
            print(f"  - {file}")
            print(f"    Error: {error}")

    print(f"\n📁 Output directory: {output_path}")
    print("=" * 60)


if __name__ == "__main__":
    import argparse

    parser = argparse.ArgumentParser(
        description="Convert files to Markdown using MarkItDown"
    )
    parser.add_argument(
        "--source", default="data", help="Source directory (default: data)"
    )
    parser.add_argument(
        "--output", default="md_data", help="Output directory (default: md_data)"
    )
    parser.add_argument(
        "--quiet", action="store_true", help="Suppress progress messages"
    )

    args = parser.parse_args()

    convert_files_to_markdown(
        source_dir=args.source, output_dir=args.output, verbose=not args.quiet
    )

