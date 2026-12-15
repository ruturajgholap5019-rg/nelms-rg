export type StatusTone = 'neutral' | 'success' | 'warning' | 'danger' | 'info';

export interface StatusBadgeProps {
  label: string;
  tone?: StatusTone;
}

const TONE_CLASSES: Record<StatusTone, string> = {
  neutral: 'border-[#E3E9EE] bg-[#F5F7F9] text-[#526779]',
  success: 'border-[#CDE7D9] bg-[#EFF8F2] text-[#287A55]',
  warning: 'border-[#F0DFC3] bg-[#FFF8EC] text-[#95611C]',
  danger: 'border-[#F0D3D3] bg-[#FFF3F3] text-[#A63F3F]',
  info: 'border-[#D3E3EF] bg-[#F0F6FB] text-[#356B91]',
};

export function StatusBadge({ label, tone = 'neutral' }: StatusBadgeProps) {
  return (
    <span className={`inline-flex min-h-6 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-semibold tracking-[0.015em] ${TONE_CLASSES[tone]}`}>
      <span className="h-1.5 w-1.5 rounded-full bg-current opacity-75" aria-hidden="true" />
      {label}
    </span>
  );
}
