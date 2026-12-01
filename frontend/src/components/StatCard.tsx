type StatCardProps = {
  label: string
  value: number | string
  tone: 'neutral' | 'danger' | 'warning' | 'success'
}

export const StatCard = ({ label, value, tone }: StatCardProps) => (
  <article className={`stat-card ${tone}`}>
    <span>{label}</span>
    <strong>{value}</strong>
  </article>
)
