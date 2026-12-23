import React from 'react';
import ArchetypeHome, { HomeProps } from './ArchetypeHome';

/** The home page from the preview's dashboard for an app with no archetype (plannedDashboard), drawn from this app's own records. */
const OverviewHome: React.FC<Omit<HomeProps, 'variant'>> = (props) => <ArchetypeHome variant="overview" {...props} />;

export default OverviewHome;
