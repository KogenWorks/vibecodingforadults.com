Feature: Living specification checked by every build
  This feature verifies that the zero-dependency living specification under spec/
  is registered as the configured spec check in .kogen/project.yaml and passes offline.

  Scenario: Configured spec check runs the living specification offline
    Given living-spec-checked-by-every-build: the repository root is available
    When living-spec-checked-by-every-build: the living specification and project configuration are checked
    Then living-spec-checked-by-every-build: ".kogen/project.yaml" registers the "spec" check running "sh spec/check.sh" directly after "build"
    And living-spec-checked-by-every-build: "spec/check.sh" is executable, passes all 13 scenarios offline, and fails when built outputs or middleware break
    And living-spec-checked-by-every-build: "spec/spec.test.mjs" rejects duplicate prose IDs, uncovered requirements, undefined steps, and unused steps
    And living-spec-checked-by-every-build: the living specification features contain no pinned prices, launch-status copy, temporary seasonal bundle copy, or content-hashed media filenames
    And living-spec-checked-by-every-build: "spec/README.md" documents the structure and explains why there is no Quint model
    And living-spec-checked-by-every-build: all living specification chapters, features, and runner files exist covering all 13 requirements
    And living-spec-checked-by-every-build: "package.json" and "package-lock.json" are unchanged from baseline
