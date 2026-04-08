"""Native OS folder picker using tkinter."""

import tkinter as tk
from tkinter import filedialog


def open_folder_picker(default_path: str = '') -> str:
    """Open a native folder picker dialog. Returns selected path or empty string."""
    root = tk.Tk()
    root.withdraw()  # Hide the root window
    root.attributes('-topmost', True)
    selected = filedialog.askdirectory(
        initialdir=default_path or '/',
        title='Choose download folder',
    )
    root.destroy()
    return selected or ''
