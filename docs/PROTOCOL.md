# Grab Go: data contract

Demo route only: Praça de Desembarque do Aeroporto Municipal de Vila Ipê to Escola Municipal Horizonte. All points are fictional and on public streets. There are no names, photos, GPS coordinates, operational details or network services in the demo.

- Batch schema: `civic-route-evidence/v1`. A batch has one stable `batch_id` and a list of observations.
- Observation columns: `observation_id`, `site_id`, `indicator`, `window`, `value`, `reference`.
- IDs `P1` (crossing after arrivals plaza), `P2` (avenue sidewalk) and `P3` (crossing near school) never change during a run.
- Indicators: `crossing`, `sidewalk`, `lighting`. Observed states: `good` or `issue`; `not_observed` means the condition was not assessed. Absence is not a finding.
- Group review by point, indicator and observation window. `good` and `issue` in the same group require review; keep both reports. Replaying an identical batch or identical observation does not add an observation.
- Transport recovery or a hash only confirms consistency, not authorship or truth. Keep results pending human review. This is not a safety certificate.
