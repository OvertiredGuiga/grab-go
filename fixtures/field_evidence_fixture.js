globalThis.CivicFixture = {
  "dataset_kind": "synthetic",
  "deliveries": [
    {
      "schema": "civic-route-evidence/v1",
      "batch_id": "BATCH-A",
      "observations": [
        {
          "observation_id": "OBS-A01",
          "site_id": "P1",
          "indicator": "crossing",
          "window": "2030-04-16 AM",
          "value": "good",
          "reference": "REF-A01"
        },
        {
          "observation_id": "OBS-A02",
          "site_id": "P2",
          "indicator": "sidewalk",
          "window": "2030-04-16 AM",
          "value": "issue",
          "reference": "REF-A02"
        },
        {
          "observation_id": "OBS-A03",
          "site_id": "P3",
          "indicator": "crossing",
          "window": "2030-04-16 AM",
          "value": "good",
          "reference": "REF-A03"
        },
        {
          "observation_id": "OBS-A04",
          "site_id": "P3",
          "indicator": "lighting",
          "window": "2030-04-16 PM",
          "value": "not_observed",
          "reference": "REF-A04"
        }
      ]
    },
    {
      "schema": "civic-route-evidence/v1",
      "batch_id": "BATCH-B",
      "observations": [
        {
          "observation_id": "OBS-B01",
          "site_id": "P1",
          "indicator": "crossing",
          "window": "2030-04-16 AM",
          "value": "issue",
          "reference": "REF-B01"
        },
        {
          "observation_id": "OBS-B02",
          "site_id": "P1",
          "indicator": "lighting",
          "window": "2030-04-16 PM",
          "value": "good",
          "reference": "REF-B02"
        },
        {
          "observation_id": "OBS-B03",
          "site_id": "P2",
          "indicator": "lighting",
          "window": "2030-04-16 PM",
          "value": "issue",
          "reference": "REF-B03"
        },
        {
          "observation_id": "OBS-B04",
          "site_id": "P3",
          "indicator": "sidewalk",
          "window": "2030-04-16 PM",
          "value": "good",
          "reference": "REF-B04"
        }
      ]
    },
    {
      "schema": "civic-route-evidence/v1",
      "batch_id": "BATCH-A",
      "observations": [
        {
          "observation_id": "OBS-A01",
          "site_id": "P1",
          "indicator": "crossing",
          "window": "2030-04-16 AM",
          "value": "good",
          "reference": "REF-A01"
        },
        {
          "observation_id": "OBS-A02",
          "site_id": "P2",
          "indicator": "sidewalk",
          "window": "2030-04-16 AM",
          "value": "issue",
          "reference": "REF-A02"
        },
        {
          "observation_id": "OBS-A03",
          "site_id": "P3",
          "indicator": "crossing",
          "window": "2030-04-16 AM",
          "value": "good",
          "reference": "REF-A03"
        },
        {
          "observation_id": "OBS-A04",
          "site_id": "P3",
          "indicator": "lighting",
          "window": "2030-04-16 PM",
          "value": "not_observed",
          "reference": "REF-A04"
        }
      ]
    },
    {
      "schema": "civic-route-evidence/v1",
      "batch_id": "BATCH-C",
      "observations": [
        {
          "observation_id": "OBS-C01",
          "site_id": "P1",
          "indicator": "sidewalk",
          "window": "2030-04-17 AM",
          "value": "good",
          "reference": "REF-C01"
        },
        {
          "observation_id": "OBS-C02",
          "site_id": "P2",
          "indicator": "sidewalk",
          "window": "2030-04-17 AM",
          "value": "good",
          "reference": "REF-C02"
        },
        {
          "observation_id": "OBS-C03",
          "site_id": "P3",
          "indicator": "crossing",
          "window": "2030-04-17 AM",
          "value": "issue",
          "reference": "REF-C03"
        },
        {
          "observation_id": "OBS-C04",
          "site_id": "P2",
          "indicator": "crossing",
          "window": "2030-04-17 PM",
          "value": "not_observed",
          "reference": "REF-C04"
        }
      ]
    }
  ],
  "execution_attempts": [
    {
      "batch_id": "BATCH-A",
      "status": "complete",
      "rows": 4,
      "conflicts": 0,
      "replays": 0
    },
    {
      "batch_id": "BATCH-B",
      "status": "interrupted_no_file",
      "rows": 4,
      "conflicts": 0,
      "replays": 0
    },
    {
      "batch_id": "BATCH-B",
      "status": "complete_retry",
      "rows": 8,
      "conflicts": 1,
      "replays": 0
    },
    {
      "batch_id": "BATCH-A",
      "status": "complete_exact_replay",
      "rows": 8,
      "conflicts": 1,
      "replays": 1
    },
    {
      "batch_id": "BATCH-C",
      "status": "complete",
      "rows": 12,
      "conflicts": 1,
      "replays": 1
    }
  ]
};
