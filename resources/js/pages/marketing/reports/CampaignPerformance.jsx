import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Box,
  Card,
  CardContent,
  CardHeader,
  Grid,
  Typography,
  CircularProgress,
} from "@mui/material";
import {
  TrendingUpRounded as CampaignIcon,
  VisibilityRounded as ViewsIcon,
  MouseRounded as ClicksIcon,
  PersonAddRounded as ConversionsIcon,
} from "@mui/icons-material";

import Page from "../../../components/Page";
import InfoCard from "../../dashboard/InfoCard";
import { blue, cyan, green, orange, purple, red } from "@mui/material/colors";
import { useFetch, useToast } from "../../../hooks";
import { formatError, numberFormat, hasReportAccess } from "../../../helpers";

import DashboardSection from "../../../components/DashboardSection";
import AssessmentSectionIcon from "@mui/icons-material/AssessmentRounded";
const CampaignPerformance = () => {
  const addToast = useToast();
  const navigate = useNavigate();

  useEffect(() => {
    const user = window.user || {};
    const privileges = user.privileges || {};
    const isAdmin = ["Admin", "Director"].includes(user.role) || user.is_admin === true || user.is_admin === 1 || user.is_admin === "1";
    if (!isAdmin && !hasReportAccess(privileges, "marketing", "campaign_performance_report")) {
      addToast({ message: "You do not have access to this report.", severity: "error" });
      navigate("/marketing/dashboard");
    }
  }, [navigate, addToast]);

  const { data, loading, error } = useFetch(
    "api/marketing/campaign-performance",
    {},
    true,
    {
      summary: {
        total_campaigns: 0,
        active_campaigns: 0,
        total_views: 0,
        total_clicks: 0,
        total_conversions: 0,
        average_ctr: 0,
      },
      campaigns: [],
    },
    (response) => response.data.data
  );

  useEffect(() => {
    document.title = `Campaign Performance - ${window.APP_NAME}`;
  }, []);

  useEffect(() => {
    if (error) {
      addToast({ message: formatError(error), severity: "error" });
    }
  }, [error, addToast]);

  if (loading) {
    return (
      <Page title="Campaign Performance">
        <Box sx={{ display: "flex", justifyContent: "center", alignItems: "center", height: "50vh" }}>
          <CircularProgress />
        </Box>
      </Page>
    );
  }

  return (
    <Page
      title="Campaign Performance"
      breadcrumbs={[
        { title: "Home" },
        { title: "Marketing Management" },
        { title: "Reports" },
        { title: "Campaign Performance" },
      ]}
    >
      <CardHeader
        title="Campaign Performance Report"
        titleTypographyProps={{
          variant: "h4",
          fontWeight: 700,
        }}
        sx={{
          p: 0,
          mb: 2,
        }}
      />

      {!loading && data ? (
        <React.Fragment>
          {/* Summary Cards */}
          <DashboardSection title="Campaign Summary" icon={<AssessmentSectionIcon />}>
            <Grid container spacing={3}>
            <Grid size={{ xs: 12, sm: 6, md: 3 }}>
              <InfoCard title="Total Campaigns" count={<>{numberFormat(data.summary.total_campaigns || 0)}</>} icon={<CampaignIcon />} color={blue[500]} />
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 3 }}>
              <InfoCard title="Total Views" count={<>{numberFormat(data.summary.total_views || 0)}</>} icon={<ViewsIcon />} color={cyan[500]} />
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 3 }}>
              <InfoCard title="Total Clicks" count={<>{numberFormat(data.summary.total_clicks || 0)}</>} icon={<ClicksIcon />} color={orange[500]} />
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 3 }}>
              <InfoCard title="Total Conversions" count={<>{numberFormat(data.summary.total_conversions || 0)}</>} icon={<ConversionsIcon />} color={green[500]} />
            </Grid>
          </Grid>
          </DashboardSection>

          {/* Campaign Details */}
          <Card>
            <CardHeader title="Campaign Details" />
            <CardContent>
              {data.campaigns && data.campaigns.length > 0 ? (
                <Grid container spacing={2}>
                  {data.campaigns.map((campaign, index) => (
                    <Grid size={{ xs: 12, sm: 6, md: 4 }} key={index}>
                      <Card variant="outlined">
                        <CardContent>
                          <Typography variant="h6" gutterBottom>
                            {campaign.name || `Campaign ${index + 1}`}
                          </Typography>
                          <Typography variant="body2" color="text.secondary" gutterBottom>
                            {campaign.description || "No description available"}
                          </Typography>
                          <Box sx={{ mt: 2 }}>
                            <Typography variant="body2">
                              Views: {numberFormat(campaign.views || 0)}
                            </Typography>
                            <Typography variant="body2">
                              Clicks: {numberFormat(campaign.clicks || 0)}
                            </Typography>
                            <Typography variant="body2">
                              CTR: {((campaign.ctr || 0) * 100).toFixed(2)}%
                            </Typography>
                          </Box>
                        </CardContent>
                      </Card>
                    </Grid>
                  ))}
                </Grid>
              ) : (
                <Box sx={{ textAlign: 'center', py: 4 }}>
                  <Typography variant="h6" color="text.secondary">
                    No campaign data available
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    Campaign performance data will appear here when available
                  </Typography>
                </Box>
              )}
            </CardContent>
          </Card>
        </React.Fragment>
      ) : (
        <Box sx={{ display: "flex", justifyContent: "center", alignItems: "center", height: "50vh" }}>
          <Typography variant="h6">No data available.</Typography>
        </Box>
      )}
    </Page>
  );
};

export default CampaignPerformance;
