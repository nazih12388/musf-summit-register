import React from 'react';
import { WingWorkspace } from '../wing/WingWorkspace';

export const UnionExecutiveDashboard = ({ activeTab, setActiveTab, isDark, setIsDark }) => (
  <WingWorkspace
    activeTab={activeTab}
    setActiveTab={setActiveTab}
    isDark={isDark}
    setIsDark={setIsDark}
  />
);

export default UnionExecutiveDashboard;
