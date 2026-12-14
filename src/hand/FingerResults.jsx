const format = (value, decimals, suffix = '') => value == null ? '—' : value.toFixed(decimals) + suffix;

export default function FingerResults({ rows }) {
  return (
    <table className="w-full text-left text-sm [&_td]:p-2 [&_th]:p-2">
      <thead><tr>{['Finger', 'Catches', 'Misses', 'Assisted', 'Accuracy', 'Avg. catch',
        'Path efficiency', 'Reach (palms)', 'Curl range'].map((label) =>
        <th key={label} scope="col">{label}</th>)}</tr></thead>
      <tbody>{rows.map((row) => (
        <tr key={row.finger} className="border-t border-white/10">
          <th scope="row">{row.finger}</th><td>{row.catches}/{row.targets}</td>
          <td>{row.misses}</td><td>{row.assisted}</td><td>{format(row.accuracy, 0, '%')}</td>
          <td>{format(row.averageCatchTime, 1, ' s')}</td>
          <td>{row.pathEfficiency == null ? '—' : format(100 * row.pathEfficiency, 0, '%')}</td>
          <td>{format(row.maxReach, 2)}</td>
          <td>{format(row.curlMin, 0, '%')} – {format(row.curlMax, 0, '%')}</td>
        </tr>
      ))}</tbody>
    </table>
  );
}
