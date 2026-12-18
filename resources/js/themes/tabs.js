/**
 * One tab design for the whole system (first used for the period buttons on
 * Branch Performance): the tabs sit side by side in one bordered group, the
 * selected one is filled with the primary colour, the others stay plain.
 * Used for MUI Tabs and ToggleButtonGroup in the light and dark themes.
 *
 * @param {object} c
 * @param {string} c.border      line between and around the tabs
 * @param {string} c.background  tab background when not selected
 * @param {string} c.hover       tab background on hover when not selected
 * @param {string} c.radius      corner radius of the group
 */
const tabOverrides = ({ border, background, hover, radius }) => {
  const selected = ({ theme }) => ({
    backgroundColor: theme.palette.primary.main,
    color: theme.palette.primary.contrastText,
    "&:hover": { backgroundColor: theme.palette.primary.dark },
  });

  return {
    MuiTabs: {
      defaultProps: {
        variant: "scrollable",
        scrollButtons: "auto",
        allowScrollButtonsMobile: true,
      },
      styleOverrides: {
        root: {
          minHeight: "auto",
        },
        indicator: {
          display: "none",
        },
        flexContainer: {
          display: "inline-flex",
          border: `1px solid ${border}`,
          borderRadius: radius,
          overflow: "hidden",
          backgroundColor: background,
        },
        flexContainerVertical: {
          display: "flex",
          "& > .MuiTab-root": {
            borderRight: 0,
            borderBottom: `1px solid ${border}`,
            "&:last-child": { borderBottom: 0 },
          },
        },
      },
    },
    MuiTab: {
      styleOverrides: {
        root: ({ theme }) => ({
          textTransform: "none",
          fontWeight: 600,
          minHeight: 36,
          minWidth: "auto",
          padding: "6px 16px",
          margin: 0,
          border: 0,
          borderRight: `1px solid ${border}`,
          borderRadius: 0,
          backgroundColor: background,
          color: theme.palette.text.secondary,
          "&:last-of-type": { borderRight: 0 },
          "&:hover": { backgroundColor: hover },
          "& .MuiTab-iconWrapper": { marginBottom: 0 },
          "&.Mui-selected": selected({ theme }),
        }),
      },
    },
    MuiToggleButtonGroup: {
      styleOverrides: {
        root: {
          backgroundColor: background,
          borderRadius: radius,
        },
      },
    },
    MuiToggleButton: {
      styleOverrides: {
        root: ({ theme }) => ({
          // Same size and text as a tab, so both look the same.
          ...theme.typography.button,
          textTransform: "none",
          fontWeight: 600,
          minHeight: 36,
          padding: "6px 16px",
          borderColor: border,
          color: theme.palette.text.secondary,
          "&:hover": { backgroundColor: hover },
          "&.Mui-selected": selected({ theme }),
        }),
      },
    },
  };
};

export default tabOverrides;
