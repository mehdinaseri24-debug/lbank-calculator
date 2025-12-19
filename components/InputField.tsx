import React from 'react';

interface InputFieldProps {
  label: string;
  value: string | number;
  onChange: (val: string) => void;
  placeholder?: string;
  icon?: React.ReactNode;
  type?: 'number' | 'text';
  step?: string;
  className?: string;
}

export const InputField: React.FC<InputFieldProps> = ({ 
  label, 
  value, 
  onChange, 
  placeholder, 
  icon,
  type = 'number',
  step = 'any',
  className
}) => {
  return (
    <div className={`flex flex-col gap-2 ${className}`}>
      <label className="text-gray-400 text-sm font-medium flex items-center gap-2">
        {icon && <span className="text-lbank-gold">{icon}</span>}
        {label}
      </label>
      <input
        type={type}
        step={type === 'number' ? step : undefined}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="bg-lbank-dark border border-lbank-border rounded-lg p-3 text-white focus:border-lbank-gold focus:outline-none focus:ring-1 focus:ring-lbank-gold transition-all text-lg font-mono"
      />
    </div>
  );
};