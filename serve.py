"""Serves this folder on port 5173. Python's own command keeps only 5 connections waiting and drops pictures when friends join together."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

ThreadingHTTPServer.request_queue_size = 128
ThreadingHTTPServer(("", 5173), SimpleHTTPRequestHandler).serve_forever()
