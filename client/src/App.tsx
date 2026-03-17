import { Router, Route } from "wouter";
import { useHashLocation } from "wouter/use-hash-location";
import Terminal from "./pages/Terminal";

function App() {
  return (
    <Router hook={useHashLocation}>
      <Route path="/" component={Terminal} />
    </Router>
  );
}

export default App;
