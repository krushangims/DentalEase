import { createTheme } from '@mui/material/styles';

const theme = createTheme({
  palette: {
    mode: 'light',
    primary: { main: '#0369A1', light: '#74ADCB', dark: '#024F79', contrastText: '#FFFFFF' },
    secondary: { main: '#14B8A6', contrastText: '#FFFFFF' },
    background: {
      default: '#F5F6FD',
      paper: '#FFFFFF',
    },
    text: {
      primary: '#0B1220',
      secondary: '#667085',
    },
    divider: '#EDF1F6',
    success: { main: '#067647' },
    warning: { main: '#B54708' },
    error: { main: '#B42318' },
    info: { main: '#2563EB', light: '#EFF4FF' },
  },
  shape: { borderRadius: 8 },
  typography: {
    fontFamily: "\"Inter\", system-ui, -apple-system, \"Segoe UI\", Roboto, sans-serif",
    h4: { fontWeight: 700, letterSpacing: '-0.01em' },
    h5: { fontWeight: 600, letterSpacing: '-0.01em' },
    h6: { fontWeight: 600 },
    subtitle1: { fontWeight: 600 },
    button: { textTransform: 'none', fontWeight: 600 },
  },
  // The shared dashboard look: white bordered cards, dark teal buttons, quiet table heads.
  components: {
  "MuiPaper": {
    "styleOverrides": {
      "root": ({ ownerState }: any) => (ownerState.variant === 'outlined' || ownerState.elevation === 1 ? {"border": "1px solid #EDF1F6", "boxShadow": "0 10px 30px rgba(31,41,90,.06), 0 0 0 1px rgba(15,23,42,.04)", "borderRadius": "16px"} : {})
    }
  },
  "MuiCard": {
    "defaultProps": {
      "elevation": 0
    },
    "styleOverrides": {
      "root": {
        "border": "1px solid #EDF1F6",
        "boxShadow": "0 10px 30px rgba(31,41,90,.06), 0 0 0 1px rgba(15,23,42,.04)",
        "borderRadius": "16px"
      }
    }
  },
  "MuiAutocomplete": {
    "styleOverrides": {
      "paper": {
        "border": "none"
      }
    }
  },
  "MuiButton": {
    "defaultProps": {
      "disableElevation": true
    },
    "styleOverrides": {
      "root": {
        "textTransform": "none",
        "fontWeight": 700,
        "borderRadius": "14px"
      },
      "sizeSmall": {
        "borderRadius": "12px"
      },
      "containedPrimary": {
        "backgroundColor": "#0369A1",
        "color": "#FFFFFF",
        "boxShadow": "0 8px 20px #0369A140",
        "&:hover": {
          "backgroundColor": "#024F79",
          "boxShadow": "0 12px 28px #0369A152"
        }
      },
      "outlinedPrimary": {
        "borderColor": "#EDF1F6",
        "color": "#0B1220",
        "backgroundColor": "#FFFFFF",
        "&:hover": {
          "borderColor": "#EDF1F6",
          "backgroundColor": "#FAFBFD"
        }
      }
    }
  },
  "MuiTableCell": {
    "styleOverrides": {
      "root": {
        "borderBottom": "1px solid #EDF1F6",
        "borderColor": "#EDF1F6",
        "fontSize": "0.875rem"
      },
      "head": {
        "fontSize": "0.75rem",
        "fontWeight": 600,
        "textTransform": "uppercase",
        "letterSpacing": "0.04em",
        "color": "#667085",
        "whiteSpace": "nowrap",
        "borderBottom": "1px solid #EDF1F6"
      }
    }
  },
  "MuiTableBody": {
    "styleOverrides": {
      "root": {
        "& .MuiTableRow-root:hover": {
          "backgroundColor": "#0369A10D"
        },
        "& .MuiTableRow-root:last-of-type .MuiTableCell-root": {
          "borderBottom": "none"
        }
      }
    }
  },
  "MuiChip": {
    "styleOverrides": {
      "root": {
        "fontWeight": 600,
        "borderRadius": "999px"
      },
      "filledPrimary": {
        "backgroundColor": "#74ADCB",
        "color": "#0369A1"
      },
      "filledInfo": {
        "backgroundColor": "#EFF4FF",
        "color": "#2563EB"
      }
    }
  },
  "MuiOutlinedInput": {
    "styleOverrides": {
      "root": {
        "backgroundColor": "#FFFFFF",
        "borderRadius": "12px",
        "& .MuiOutlinedInput-notchedOutline": {
          "borderColor": "#EDF1F6"
        },
        "&:hover .MuiOutlinedInput-notchedOutline": {
          "borderColor": "#667085"
        },
        "&.Mui-focused": {
          "boxShadow": "0 0 0 4px #0369A126"
        }
      }
    }
  },
  "MuiDivider": {
    "styleOverrides": {
      "root": {
        "borderColor": "#EDF1F6"
      }
    }
  },
  "MuiAlert": {
    "styleOverrides": {
      "root": {
        "borderRadius": "12px",
        "alignItems": "center"
      },
      "standardInfo": {
        "border": "1px solid #2563EB33"
      },
      "standardSuccess": {
        "border": "1px solid #06764733"
      },
      "standardWarning": {
        "border": "1px solid #B5470833"
      },
      "standardError": {
        "border": "1px solid #B4231833"
      }
    }
  },
  "MuiTabs": {
    "styleOverrides": {
      "indicator": {
        "height": 3,
        "borderRadius": "3px 3px 0 0"
      }
    }
  },
  "MuiTableHead": {
    "styleOverrides": {
      "root": {
        "backgroundColor": "#0369A10A"
      }
    }
  },
  "MuiAvatar": {
    "styleOverrides": {
      "colorDefault": {
        "backgroundColor": "#0369A11F",
        "color": "#0369A1",
        "fontWeight": 700
      }
    }
  },
  "MuiListItemIcon": {
    "styleOverrides": {
      "root": {
        "color": "#0369A1",
        "minWidth": 40
      }
    }
  },
  "MuiLinearProgress": {
    "styleOverrides": {
      "root": {
        "height": 8,
        "borderRadius": "999px",
        "backgroundColor": "#0369A11A"
      },
      "bar": {
        "borderRadius": "999px"
      }
    }
  },
  "MuiDialog": {
    "styleOverrides": {
      "paper": {
        "borderRadius": "16px"
      }
    }
  },
  "MuiPopover": {
    "styleOverrides": {
      "paper": {
        "borderRadius": "12px"
      }
    }
  },
  "MuiMenu": {
    "styleOverrides": {
      "paper": {
        "borderRadius": "12px"
      }
    }
  },
  "MuiTab": {
    "styleOverrides": {
      "root": {
        "textTransform": "none",
        "fontWeight": 600,
        "minHeight": 44
      }
    }
  }
},
});

export default theme;
