import { placeholder } from '@awaz/shared';
import { Text, View } from 'react-native';

export default function Index() {
  return (
    <View style={{ flex: 1, justifyContent: 'center', padding: 20 }}>
      <Text>{placeholder}</Text>
    </View>
  );
}
