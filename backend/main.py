"""
Main entry point for World Cup 2026 Simulator Backend.

Usage:
    python main.py [--port PORT] [--host HOST]
"""

import argparse
import uvicorn
import os
import sys

# Add current directory to path
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from api.routes import app


def main():
    parser = argparse.ArgumentParser(description='World Cup 2026 Simulator API')
    parser.add_argument('--port', type=int, default=8000, help='Port to run server on')
    parser.add_argument('--host', type=str, default='0.0.0.0', help='Host to bind to')
    parser.add_argument('--reload', action='store_true', help='Enable auto-reload')
    args = parser.parse_args()
    
    print("""
    ╔═══════════════════════════════════════════════════════════╗
    ║                                                           ║
    ║   🏆 World Cup 2026 Probabilistic Forecasting System 🏆   ║
    ║                                                           ║
    ╠═══════════════════════════════════════════════════════════╣
    ║                                                           ║
    ║   API Endpoints:                                          ║
    ║   • GET  /           - Health check                       ║
    ║   • GET  /teams      - List all teams with Elo ratings    ║
    ║   • GET  /groups     - Get group assignments              ║
    ║   • POST /train      - Train prediction model             ║
    ║   • POST /simulate   - Run Monte Carlo simulations        ║
    ║   • GET  /results    - Get simulation results             ║
    ║   • POST /simulate/single - Single tournament simulation  ║
    ║   • GET  /predict/{a}/{b} - Predict single match          ║
    ║                                                           ║
    ╚═══════════════════════════════════════════════════════════╝
    """)
    
    uvicorn.run(
        "api.routes:app",
        host=args.host,
        port=args.port,
        reload=args.reload,
        log_level="info"
    )


if __name__ == '__main__':
    main()
