import React from "react";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Grid from "@mui/material/Grid";
import InputAdornment from "@mui/material/InputAdornment";
import SearchIcon from "@mui/icons-material/SearchRounded";
import TextField from "../../../components/TextField";
import Select from "../../../components/Select";
import useFetch from "../../../hooks/useFetch";

import { throttle } from "../../../helpers";
import { canManageClinics } from "../../../helpers/activeClinic";

const Filters = ({ params, setParams, ...rest }) => {
  const managesBranches = canManageClinics(window.user);
  const { data: clinics } = useFetch(
    "api/clinics",
    { per_page: 100 },
    managesBranches,
    [],
    (response) => response.data.data.data
  );
  const { data: departments } = useFetch(
    "api/departments",
    {
      status: "Active",
      per_page: 500,
    },
    true,
    [],
    (response) => response.data.data.data
  );
  const { data: jobTitles } = useFetch(
    "api/job-titles",
    {
      status: "Active",
      per_page: 500,
    },
    true,
    [],
    (response) => response.data.data.data
  );

  return (
    <Card
      variant="outlined"
      {...rest}
      sx={{
        bgcolor: "background.default",
        ...(rest && rest.sx),
      }}
    >
      <CardContent>
        <Grid
          container
          spacing={2}
        >
          {managesBranches ? (
            <Grid size={{ xs: 12, sm: 6, md: 4, lg: 2 }}>
              <Select
                label="Branch"
                fullWidth
                options={[{ id: "all", name: "All branches" }, ...(clinics || [])]}
                optionsLabel="name"
                optionsValue="id"
                value={params.branch_id ?? "all"}
                onChange={(value) => setParams({ ...params, branch_id: value || "all", page: 1 })}
              />
            </Grid>
          ) : null}
          <Grid size={{ xs: 12, sm: 6, md: 4, lg: 2 }}>
            <TextField
              fullWidth
              label="Full Name"
              placeholder="Search"
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <SearchIcon fontSize="small" />
                  </InputAdornment>
                ),
              }}
              onChange={(value) =>
                throttle(() => setParams({ ...params, name: value }), 1000)
              }
            />
          </Grid>
          <Grid size={{ xs: 12, sm: 6, md: 4, lg: 2 }}>
            <TextField
              fullWidth
              label="Employee Number"
              placeholder="Search"
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <SearchIcon fontSize="small" />
                  </InputAdornment>
                ),
              }}
              onChange={(value) =>
                throttle(
                  () => setParams({ ...params, employee_number: value }),
                  1000
                )
              }
            />
          </Grid>
          <Grid size={{ xs: 12, sm: 6, md: 4, lg: 2 }}>
            <Select
              label="Gender"
              fullWidth
              options={["Male", "Female"]}
              clearable
              onChange={(value) => setParams({ ...params, gender: value })}
            />
          </Grid>
          <Grid size={{ xs: 12, sm: 6, md: 4, lg: 2 }}>
            <Select
              label="Department"
              fullWidth
              options={departments}
              optionsLabel="name"
              optionsValue="id"
              clearable
              onChange={(value) =>
                setParams({ ...params, department_id: value })
              }
            />
          </Grid>
          <Grid size={{ xs: 12, sm: 6, md: 4, lg: 2 }}>
            <Select
              label="Job Title"
              fullWidth
              options={jobTitles}
              optionsLabel="name"
              optionsValue="id"
              clearable
              onChange={(value) =>
                setParams({ ...params, job_title_id: value })
              }
            />
          </Grid>
        </Grid>
      </CardContent>
    </Card>
  );
};

export default Filters;
