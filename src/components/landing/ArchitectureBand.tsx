import React from 'react';

const COMPARISON_ROWS = [
  {
    feature: 'Win rule',
    streakApps: 'Resets to zero after one miss',
    vantage: 'Wins lock at 80% completion',
  },
  {
    feature: 'Benchmark',
    streakApps: 'Counters with zero pace',
    vantage: 'Races your best recorded day',
  },
  {
    feature: 'Focus clock',
    streakApps: 'Stops flat at zero',
    vantage: 'Banks overtime past 00:00',
  },
  {
    feature: 'Storage',
    streakApps: 'Requires login before use',
    vantage: 'Local DB plus cloud sync',
  },
];

const SYSTEM_PILLARS = [
  {
    title: 'Local speed',
    copy: 'Every toggle saves offline immediately.',
  },
  {
    title: 'Cloud sync',
    copy: 'Same arena across Windows, Android, Web.',
  },
  {
    title: 'Quiet alerts',
    copy: 'Morning and night nudges protect 80%.',
  },
];

export const ArchitectureBand: React.FC = () => {
  return (
    <section id="system" className="valabaster">
      <div className="vsite__container">
        <div className="vshowcase__head">
          <h2 className="vsection-title">
            Built to replace brittle streaks
          </h2>
          <p className="vsection-lead">
            One off night never erases forty clean mornings.
          </p>
        </div>

        <table className="vcompare">
          <thead>
            <tr>
              <th scope="col">Dimension</th>
              <th scope="col">Typical streak apps</th>
              <th scope="col">Vantage system</th>
            </tr>
          </thead>
          <tbody>
            {COMPARISON_ROWS.map((row) => (
              <tr key={row.feature}>
                <td className="vcompare__key">{row.feature}</td>
                <td className="vcompare__old" data-label="Typical streak apps">
                  {row.streakApps}
                </td>
                <td className="vcompare__vantage" data-label="Vantage system">
                  {row.vantage}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="vparity">
          {SYSTEM_PILLARS.map((pillar) => (
            <div key={pillar.title} className="vparity__item">
              <h3 className="vparity__title">{pillar.title}</h3>
              <p className="vparity__copy">{pillar.copy}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
