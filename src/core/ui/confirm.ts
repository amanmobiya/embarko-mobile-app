import { Alert } from 'react-native';

/**
 * Asks once before something that can't be taken back, in the phone's own
 * dialog. The title names what is about to happen and to what; the button
 * says the action in its own words, never "OK".
 */
export function confirm(options: {
  title: string;
  body?: string;
  /** The action's own words: "Remove domain". */
  cta: string;
  /** Red on iOS: for removing or replacing something. */
  destructive?: boolean;
  /** The way out. "Cancel" unless the web says it differently ("Keep it"). */
  dismiss?: string;
  onConfirm: () => void;
  /** Called when the person backs out, by the button or by tapping away. */
  onCancel?: () => void;
}): void {
  Alert.alert(
    options.title,
    options.body,
    [
      { text: options.dismiss ?? 'Cancel', style: 'cancel', onPress: options.onCancel },
      {
        text: options.cta,
        style: options.destructive ? 'destructive' : 'default',
        onPress: options.onConfirm,
      },
    ],
    // Android: tapping outside the dialog is backing out too.
    { cancelable: true, onDismiss: options.onCancel },
  );
}
