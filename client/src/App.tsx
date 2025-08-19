import { Router, Route, Switch } from 'wouter';
import { ThemeProvider } from './context/ThemeContext';
import { SocketProvider } from './context/SocketContext';
import Layout from './components/Layout';
import Dashboard from './pages/Dashboard';
import Devices from './pages/Devices';
import Security from './pages/Security';
import RouterSettings from './pages/RouterSettings';
import Settings from './pages/Settings';
import Logs from './pages/Logs';

export default function App() {
  return (
    <ThemeProvider>
      <SocketProvider>
        <Router>
          <Layout>
            <Switch>
              <Route path="/" component={Dashboard} />
              <Route path="/devices" component={Devices} />
              <Route path="/security" component={Security} />
              <Route path="/router" component={RouterSettings} />
              <Route path="/logs" component={Logs} />
              <Route path="/settings" component={Settings} />
              <Route>
                <div className="flex items-center justify-center h-96">
                  <div className="text-center">
                    <h1 className="text-2xl font-bold text-muted-foreground mb-4">404 - Page Not Found</h1>
                    <p className="text-muted-foreground">The page you're looking for doesn't exist.</p>
                  </div>
                </div>
              </Route>
            </Switch>
          </Layout>
        </Router>
      </SocketProvider>
    </ThemeProvider>
  );
}