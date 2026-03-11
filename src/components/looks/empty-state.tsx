interface EmptyStateProps {
  icon: string
  title: string
  description: string
  action?: React.ReactNode
}

export function EmptyState({ icon, title, description, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center py-16 px-6 text-center">
      <span className="text-5xl mb-4">{icon}</span>
      <h3 className="text-xl font-semibold text-zinc-200 mb-2">{title}</h3>
      <p className="text-zinc-400 text-[18px] max-w-md mb-6">{description}</p>
      {action && <div>{action}</div>}
    </div>
  )
}
