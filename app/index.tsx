// app/index.tsx — entry route. The real redirect logic lives in _layout.tsx;
// this just guarantees a default screen component exists.

import { Redirect } from 'expo-router';

export default function Index() {
  return <Redirect href="/login" />;
}
