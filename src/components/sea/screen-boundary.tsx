import {Component,type ReactNode} from 'react';
import {ErrorPanel} from './standards';
export class SeaScreenBoundary extends Component<{children:ReactNode;page:string},{failed:boolean}>{
 override state={failed:false};
 static getDerivedStateFromError(){return {failed:true};}
 override render(){return this.state.failed?<ErrorPanel what="This SEA view could not load." where={this.props.page} fix="Try again. Your filters and saved changes are kept." onRetry={()=>this.setState({failed:false})}/>:this.props.children;}
}
