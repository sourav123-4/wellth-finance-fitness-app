import { createNavigationContainerRef } from '@react-navigation/native';

import { RootStackParamList } from './route-types';

export const navigationRef = createNavigationContainerRef<RootStackParamList>();
