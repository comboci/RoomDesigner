# NR-01 — Network rack source audit

Baseline: 68f8fc0a1f814f16c905409da13f6c66c1a0c4f3. Target: dev/roomdesigner-electrical-20261219 (owner approved).

Electrical panel is a configurable catalog device; do not modify it. Existing network-riser and television plan symbols use Ethernet definitions in index.html devicePortDefinitions. Existing portInfo, matchingDevicePort, portsForDisplay, addPlanSymbol and toolbox insertion provide reusable geometry, stable IDs and placement. connection-model.js already defines ethernet. Use a distinct network-rack kind, simple rectangular artwork and Persian label. NR-02 adds independent artwork/definition; NR-03 adds Ethernet ports; NR-04 verifies placement and editing integration; NR-05 audits persistence/export and final CI. Eight ports (four per side) are a proposal, not a handoff requirement. No build, runtime tests or CI initiated for this audit.
