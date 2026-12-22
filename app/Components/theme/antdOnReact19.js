// Ant Design 5 draws pop-up messages and "are you sure?" boxes with a React
// function that React 19 removed, so without this they silently never appear.
// https://ant.design/docs/react/v5-for-19
import { unstableSetRender } from 'antd';
import { createRoot } from 'react-dom/client';

unstableSetRender((node, container) => {
  container._reactRoot ||= createRoot(container);
  const root = container._reactRoot;
  root.render(node);
  return async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
    root.unmount();
  };
});
