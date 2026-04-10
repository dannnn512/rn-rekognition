/**
 * @format
 */

import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import App from '../App';

jest.mock('react-native-vision-camera', () => {
  const MockReact = require('react');
  const {View} = require('react-native');

  return {
    Camera: MockReact.forwardRef(() => MockReact.createElement(View, null)),
    useCameraDevice: jest.fn(() => ({id: 'mock-front-camera'})),
  };
});

jest.mock('react-native-fs', () => ({
  readFile: jest.fn(),
}));

test('renders correctly', async () => {
  await ReactTestRenderer.act(() => {
    ReactTestRenderer.create(<App />);
  });
});
