"""
Maptelli Pre-Commit Hook
Runs linting and basic validation before commits.
"""
import subprocess
import sys

def run_command(cmd, cwd=None):
    """Run a command and return success status."""
    try:
        result = subprocess.run(
            cmd,
            shell=True,
            cwd=cwd,
            capture_output=True,
            text=True
        )
        return result.returncode == 0, result.stdout, result.stderr
    except Exception as e:
        return False, "", str(e)

def main():
    errors = []
    
    # Backend linting (if Python files changed)
    print("[Maptelli] Checking backend...")
    success, stdout, stderr = run_command("python -m ruff check .", cwd="backend")
    if not success:
        errors.append(f"Backend lint errors:\n{stderr}")
    
    # Frontend linting (if frontend files changed)
    print("[Maptelli] Checking frontend...")
    success, stdout, stderr = run_command("npm run lint", cwd="frontend")
    if not success:
        errors.append(f"Frontend lint errors:\n{stderr}")
    
    if errors:
        print("\n[Maptelli] Pre-commit checks failed:")
        for error in errors:
            print(error)
        sys.exit(1)
    
    print("[Maptelli] Pre-commit checks passed!")
    sys.exit(0)

if __name__ == "__main__":
    main()
