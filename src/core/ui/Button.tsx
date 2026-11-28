import { cva, type VariantProps } from 'class-variance-authority';
import { ActivityIndicator, Pressable, Text, type PressableProps } from 'react-native';

import { cn } from './cn';

/**
 * The panel's button, after the web one (hostnsoft app/components/ui/button).
 * At least 44pt tall, so it is always easy to hit.
 */
const button = cva('min-h-[44px] flex-row items-center justify-center gap-2 px-5', {
  variants: {
    variant: {
      primary: 'bg-primary active:opacity-80',
      outline: 'border border-control bg-transparent active:bg-muted',
      ghost: 'bg-transparent active:bg-muted',
    },
    disabled: { true: 'opacity-50', false: '' },
  },
  defaultVariants: { variant: 'primary', disabled: false },
});

const label = cva('text-base font-semibold', {
  variants: {
    variant: {
      primary: 'text-primary-foreground',
      outline: 'text-foreground',
      ghost: 'text-foreground',
    },
  },
  defaultVariants: { variant: 'primary' },
});

type Props = Omit<PressableProps, 'children'> &
  Pick<VariantProps<typeof button>, 'variant'> & {
    children: string;
    /** Shows a spinner and stops presses, keeping the button's words. */
    busy?: boolean;
    className?: string;
  };

export function Button({ children, variant, busy, disabled, className, ...rest }: Props) {
  const off = disabled || busy;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!off, busy: !!busy }}
      disabled={off}
      className={cn(button({ variant, disabled: !!off }), className)}
      {...rest}
    >
      {busy ? <ActivityIndicator size="small" /> : null}
      <Text className={label({ variant })}>{children}</Text>
    </Pressable>
  );
}
