import { StyleProp, Text, TextStyle } from 'react-native';
import { useBrand } from '../context/BrandContext';

export default function BrandName({ style }: { style?: StyleProp<TextStyle> }) {
  const { name } = useBrand();
  return <Text style={style}>{name}</Text>;
}
