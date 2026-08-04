import React from 'react';
import { Check, Shield, Zap, Sparkles, Settings, Users, Lock } from 'lucide-react';
import { SubscriptionPlan } from '../../types';
import { DEFAULT_SUBSCRIPTION_PLANS } from '../../services/notificationService';
import { cn } from '../../lib/utils';
import { Input } from '../ui/input';
import { Label } from '../ui/label';

export interface SubscriptionPlanSelectorProps {
  selectedPlanId: string;
  onSelectPlan: (plan: SubscriptionPlan) => void;
  customSeats?: number;
  customPrice?: number;
  onCustomSeatsChange?: (seats: number) => void;
  onCustomPriceChange?: (price: number) => void;
  disabled?: boolean;
  className?: string;
  allowCustom?: boolean;
  plans?: SubscriptionPlan[];
}

export const SubscriptionPlanSelector: React.FC<SubscriptionPlanSelectorProps> = ({
  selectedPlanId,
  onSelectPlan,
  customSeats = 150,
  customPrice = 1200,
  onCustomSeatsChange,
  onCustomPriceChange,
  disabled = false,
  className,
  allowCustom = true,
  plans: propPlans,
}) => {
  const activePlans = propPlans || DEFAULT_SUBSCRIPTION_PLANS;
  const plans = allowCustom
    ? activePlans
    : activePlans.filter((p) => p.id !== 'custom');

  const selectedPlan = plans.find((p) => p.id === selectedPlanId) || plans[1] || plans[0];

  const getPlanIcon = (id: string) => {
    switch (id) {
      case 'micro':
        return <Users className="w-4 h-4 text-emerald-600" />;
      case 'standard':
        return <Zap className="w-4 h-4 text-blue-600" />;
      case 'growth':
        return <Sparkles className="w-4 h-4 text-indigo-600" />;
      case 'enterprise':
        return <Shield className="w-4 h-4 text-purple-600" />;
      case 'custom':
        return <Settings className="w-4 h-4 text-amber-600" />;
      default:
        return <Zap className="w-4 h-4 text-primary" />;
    }
  };

  return (
    <div className={cn('space-y-4', className)}>
      <div className="flex items-center justify-between">
        <div>
          <Label className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
            Select Subscription Plan <span className="text-red-500">*</span>
          </Label>
          <p className="text-xs text-slate-500">
            Active seat capacity and monthly billing are determined by the selected plan.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {plans.map((plan) => {
          const isSelected = selectedPlanId === plan.id;
          const isCustom = plan.id === 'custom';

          return (
            <div
              key={plan.id}
              onClick={() => {
                if (!disabled) {
                  if (isCustom) {
                    onSelectPlan({
                      ...plan,
                      seatLimit: customSeats,
                      price: customPrice,
                    });
                  } else {
                    onSelectPlan(plan);
                  }
                }
              }}
              className={cn(
                'relative p-4 rounded-2xl border-2 transition-all cursor-pointer flex flex-col justify-between',
                isSelected
                  ? 'border-primary bg-primary/5 shadow-sm'
                  : 'border-slate-200 hover:border-slate-300 bg-white hover:bg-slate-50/50',
                disabled && 'opacity-60 pointer-events-none'
              )}
            >
              <div>
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <div className="p-1.5 rounded-lg bg-slate-100">{getPlanIcon(plan.id)}</div>
                    <span className="font-bold text-slate-900 text-sm">{plan.name}</span>
                  </div>
                  {isSelected && (
                    <div className="w-5 h-5 rounded-full bg-primary text-white flex items-center justify-center">
                      <Check className="w-3 h-3 stroke-[3]" />
                    </div>
                  )}
                </div>

                <div className="mt-2 mb-3">
                  <div className="flex items-baseline gap-1">
                    <span className="text-xl font-black text-slate-900">
                      {isCustom ? `₹${customPrice}` : `₹${plan.price}`}
                    </span>
                    <span className="text-xs text-slate-500 font-medium">/ month</span>
                  </div>
                  <div className="inline-flex items-center gap-1 mt-1 px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 text-xs font-bold">
                    <Users className="w-3 h-3 text-slate-500" />
                    {isCustom ? `${customSeats} Active Seats` : `${plan.seatLimit} Active Seats`}
                  </div>
                </div>

                {plan.features && plan.features.length > 0 && (
                  <ul className="space-y-1 mt-2">
                    {plan.features.map((feat, i) => (
                      <li key={i} className="text-[11px] text-slate-600 flex items-center gap-1.5">
                        <Check className="w-3 h-3 text-emerald-500 shrink-0" />
                        <span className="truncate">{feat}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {selectedPlanId === 'custom' && (
        <div className="p-4 rounded-2xl bg-amber-50/60 border border-amber-200 space-y-3 animate-in fade-in-50">
          <div className="flex items-center gap-2">
            <Settings className="w-4 h-4 text-amber-600" />
            <span className="text-xs font-bold text-amber-900">Custom Plan Configuration</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label className="text-xs font-semibold text-slate-700">Custom Active Seats</Label>
              <Input
                type="number"
                min={1}
                max={5000}
                value={customSeats}
                onChange={(e) => {
                  const val = parseInt(e.target.value) || 1;
                  onCustomSeatsChange?.(val);
                  onSelectPlan({
                    ...selectedPlan,
                    seatLimit: val,
                    price: customPrice,
                  });
                }}
                className="rounded-xl font-bold bg-white"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-semibold text-slate-700">Custom Monthly Price (₹)</Label>
              <Input
                type="number"
                min={0}
                value={customPrice}
                onChange={(e) => {
                  const val = parseInt(e.target.value) || 0;
                  onCustomPriceChange?.(val);
                  onSelectPlan({
                    ...selectedPlan,
                    seatLimit: customSeats,
                    price: val,
                  });
                }}
                className="rounded-xl font-bold bg-white"
              />
            </div>
          </div>
        </div>
      )}

      {selectedPlanId !== 'custom' && (
        <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between text-xs text-slate-600">
          <div className="flex items-center gap-2">
            <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span>
              Seat limit locked to <strong className="text-slate-900">{selectedPlan.seatLimit} seats</strong> for {selectedPlan.name}.
            </span>
          </div>
          <span className="text-[11px] font-bold text-slate-500">Plan: ₹{selectedPlan.price}/mo</span>
        </div>
      )}
    </div>
  );
};
