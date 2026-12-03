# Adoption metrics

Use GitHub's own repository metrics to estimate reach. The app does not send
usage or install telemetry.

## Forks

Open the canonical repository page and read its **Forks** count. This is the
number of repositories in the fork network, not a count of people who installed
or still use the app. A student can also clone without forking, and one person
can make more than one fork.

## Clones and visitors

For the canonical repository, open **Insights → Traffic**. GitHub shows full
clones, unique cloners, views, and unique visitors for the previous 14 days.
These are useful short-term trends, not lifetime totals. In particular, cloning
a student's fork is traffic on that fork, so it does not appear in the
canonical repository's clone graph. GitHub exposes traffic details only to
people with write access to the repository.

## Release downloads

If a release later includes uploaded installer/archive assets, each asset has
a GitHub download count. This source-based version has no installer asset, so
those counts do not measure its `git clone` installs. GitHub's automatically
generated source archives are not a reliable count of installs either.

For this fork-and-clone distribution, the practical signals are the fork count
and the canonical repo's recent unique cloners. They cannot tell you the exact
number of active users. Getting per-install counts would require adding an
explicit telemetry service to the app; that would send data from students'
machines and should only be added with a clear opt-in and privacy notice.

References: [GitHub repository traffic](https://docs.github.com/en/repositories/viewing-activity-and-data-for-your-repository/viewing-traffic-to-a-repository), [GitHub release API](https://docs.github.com/en/rest/releases/releases).
