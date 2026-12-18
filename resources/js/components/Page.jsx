import React, { useCallback, useMemo, useState } from "react";
import { useParams } from "react-router-dom";
import {
  Box,
  Breadcrumbs,
  Divider,
  Link,
  Paper,
  Stack,
  Typography,
} from "@mui/material";
import ChevronRightIcon from "@mui/icons-material/ChevronRightRounded";
import BackButton, { PageBackContext } from "./BackButton";

// A route that names one record (":patientId", ":id", ":billId", ...) is a detail page.
const isRecordParam = (name) => name === "id" || /Id$/.test(name);

const Header = ({
  title,
  subtitle,
  leading,
  trailing,
  containerProps,
  titleProps,
}) => {
  return (
    <Stack
      direction="row"
      spacing={2}
      alignItems="center"
      flexWrap="wrap"
      px={2}
      py={1.5}
      borderRadius={(theme) =>
        `${theme.shape.borderRadius}px ${theme.shape.borderRadius}px 0 0`
      }
      {...containerProps}
    >
      {leading}
      {title ? (
        <React.Fragment>
          <Box flexGrow={1}>
            <Typography
              variant="h6"
              fontWeight={700}
              {...titleProps}
            >
              {title}
            </Typography>
            {subtitle ? (
              <Typography
                variant="subtitle2"
                color="textSecondary"
              >
                {subtitle}
              </Typography>
            ) : null}
          </Box>
        </React.Fragment>
      ) : null}
      {trailing}
    </Stack>
  );
};

/**
 * back: "auto" (default) shows a Back button on detail pages, true always, false never.
 * A page with its own Back button hides this one with useOwnBackButton().
 */
const Page = ({ breadcrumbs, children, back = "auto" }) => {
  breadcrumbs = breadcrumbs || [];

  const params = useParams();
  const [ownBackButtons, setOwnBackButtons] = useState(0);
  const suppress = useCallback(() => {
    setOwnBackButtons((n) => n + 1);
    return () => setOwnBackButtons((n) => n - 1);
  }, []);
  const backContext = useMemo(() => ({ suppress }), [suppress]);

  const isDetailPage = Object.entries(params).some(([name, value]) => isRecordParam(name) && value);
  const showBack = ownBackButtons === 0 && (back === true || (back === "auto" && isDetailPage));
  // Opened directly, go to the closest list in the breadcrumbs.
  const fallback = [...breadcrumbs].reverse().find((e) => e.to)?.to;

  const getBreadcrumbs = () => {
    return (
      <Breadcrumbs separator={<ChevronRightIcon fontSize="small" />}>
        {breadcrumbs.map((e, i, a) => {
          if (e.to) {
            return (
              <Link
                key={e.title}
                color="inherit"
                fontSize="small"
                href={e.to}
              >
                {e.title}
              </Link>
            );
          }

          return (
            <Typography
              key={e.title}
              {...(i === a.length - 1 ? { color: "text.primary" } : {})}
              fontSize="small"
            >
              {e.title}
            </Typography>
          );
        })}
      </Breadcrumbs>
    );
  };

  return (
    <React.Fragment>
      {breadcrumbs.length || showBack ? (
        <React.Fragment>
          <Paper
            square
            variant="elevation"
            elevation={0}
            sx={{ 
              px: { xs: 2, sm: 2, md: 3 }, 
              py: 1,
              width: '100%',
              maxWidth: '100%',
            }}
          >
            <Stack direction="row" alignItems="center" spacing={2}>
              <Box flexGrow={1} minWidth={0}>
                {getBreadcrumbs()}
              </Box>
              {showBack ? <BackButton size="small" fallback={fallback} /> : null}
            </Stack>
          </Paper>
          <Divider />
        </React.Fragment>
      ) : null}
      <Box 
        sx={{ 
          width: '100%',
          maxWidth: '100%',
          m: 0,
          p: { xs: 2, sm: 2, md: 3 },
          pt: { xs: 3, sm: 3, md: 4 },
          boxSizing: 'border-box',
        }}
      >
        <PageBackContext.Provider value={backContext}>{children}</PageBackContext.Provider>
      </Box>
    </React.Fragment>
  );
};

export { Header };
export default Page;
