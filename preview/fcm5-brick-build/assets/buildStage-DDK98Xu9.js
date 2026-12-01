import{B as e,Bn as t,F as n,G as r,Jn as i,Pn as a,Pt as o,Q as s,V as c,Z as l,a as u,ar as d,c as f,dt as p,et as m,ft as h,ir as g,j as _,kt as ee,lt as v,pt as te,rr as ne,ur as re}from"./three.core-Fh7fulfs.js";import{t as ie}from"./stage-BguV5v9A.js";import{b as y,f as b,g as x,m as ae,p as oe,v as se}from"./rules-BSetGORn.js";import{E as ce,F as S,I as C,M as le,t as ue}from"./studio-DLVkkIg_.js";import{t as w}from"./tokens-BM2IYUTC.js";import{c as de,l as T,p as fe}from"./buildView-Casl3z0W.js";import"./hold-DNC34rJ-.js";import{t as pe}from"./rest-CYkqpplo.js";C.line={worldUnits:{value:1},linewidth:{value:1},resolution:{value:new ne},dashOffset:{value:0},dashScale:{value:1},dashSize:{value:1},gapSize:{value:1}},S.line={uniforms:i.merge([C.common,C.fog,C.line]),vertexShader:`
		#include <common>
		#include <color_pars_vertex>
		#include <fog_pars_vertex>
		#include <logdepthbuf_pars_vertex>
		#include <clipping_planes_pars_vertex>

		uniform float linewidth;
		uniform vec2 resolution;

		attribute vec3 instanceStart;
		attribute vec3 instanceEnd;

		attribute vec3 instanceColorStart;
		attribute vec3 instanceColorEnd;

		#ifdef WORLD_UNITS

			varying vec4 worldPos;
			varying vec3 worldStart;
			varying vec3 worldEnd;

			#ifdef USE_DASH

				varying vec2 vUv;

			#endif

		#else

			varying vec2 vUv;

		#endif

		#ifdef USE_DASH

			uniform float dashScale;
			attribute float instanceDistanceStart;
			attribute float instanceDistanceEnd;
			varying float vLineDistance;

		#endif

		float trimSegmentAlpha( const in vec4 start, const in vec4 end ) {

			// compute the interpolation factor needed to trim the segment so it terminates
			// between the camera plane and the near plane

			// conservative estimate of the near plane
			float a = projectionMatrix[ 2 ][ 2 ]; // 3nd entry in 3th column
			float b = projectionMatrix[ 3 ][ 2 ]; // 3nd entry in 4th column

			// we need different nearEstimate formula for reversed and default depth buffer
			// a is positive with a reversed depth buffer so it can be used for controlling the code flow
			float nearEstimate = ( a > 0.0 ) ? ( - b / ( a + 1.0 ) ) : ( - 0.5 * b / a );

			return ( nearEstimate - start.z ) / ( end.z - start.z );

		}

		void main() {

			#ifdef USE_COLOR

				vColor.xyz = ( position.y < 0.5 ) ? instanceColorStart : instanceColorEnd;

			#endif

			float aspect = resolution.x / resolution.y;

			// camera space
			vec4 start = modelViewMatrix * vec4( instanceStart, 1.0 );
			vec4 end = modelViewMatrix * vec4( instanceEnd, 1.0 );

			#ifdef USE_DASH

				float lineDistanceStart = dashScale * instanceDistanceStart;
				float lineDistanceEnd = dashScale * instanceDistanceEnd;

			#endif

			#ifdef WORLD_UNITS

				worldStart = start.xyz;
				worldEnd = end.xyz;

			#else

				vUv = uv;

			#endif

			// special case for perspective projection, and segments that terminate either in, or behind, the camera plane
			// clearly the gpu firmware has a way of addressing this issue when projecting into ndc space
			// but we need to perform ndc-space calculations in the shader, so we must address this issue directly
			// perhaps there is a more elegant solution -- WestLangley

			bool perspective = ( projectionMatrix[ 2 ][ 3 ] == - 1.0 ); // 4th entry in the 3rd column

			if ( perspective ) {

				if ( start.z < 0.0 && end.z >= 0.0 ) {

					float alpha = trimSegmentAlpha( start, end );
					end.xyz = mix( start.xyz, end.xyz, alpha );

					#ifdef USE_DASH

						lineDistanceEnd = mix( lineDistanceStart, lineDistanceEnd, alpha );

					#endif

				} else if ( end.z < 0.0 && start.z >= 0.0 ) {

					float alpha = trimSegmentAlpha( end, start );
					start.xyz = mix( end.xyz, start.xyz, alpha );

					#ifdef USE_DASH

						lineDistanceStart = mix( lineDistanceEnd, lineDistanceStart, alpha );

					#endif

				}

			}

			#ifdef USE_DASH

				vLineDistance = ( position.y < 0.5 ) ? lineDistanceStart : lineDistanceEnd;
				vUv = uv;

			#endif

			// clip space
			vec4 clipStart = projectionMatrix * start;
			vec4 clipEnd = projectionMatrix * end;

			// ndc space
			vec3 ndcStart = clipStart.xyz / clipStart.w;
			vec3 ndcEnd = clipEnd.xyz / clipEnd.w;

			// direction
			vec2 dir = ndcEnd.xy - ndcStart.xy;

			// account for clip-space aspect ratio
			dir.x *= aspect;
			dir = normalize( dir );

			#ifdef WORLD_UNITS

				vec3 worldDir = normalize( end.xyz - start.xyz );
				vec3 tmpFwd = normalize( mix( start.xyz, end.xyz, 0.5 ) );
				vec3 worldUp = normalize( cross( worldDir, tmpFwd ) );
				vec3 worldFwd = cross( worldDir, worldUp );
				worldPos = position.y < 0.5 ? start: end;

				// height offset
				float hw = linewidth * 0.5;
				worldPos.xyz += position.x < 0.0 ? hw * worldUp : - hw * worldUp;

				// don't extend the line if we're rendering dashes because we
				// won't be rendering the endcaps
				#ifndef USE_DASH

					// cap extension
					worldPos.xyz += position.y < 0.5 ? - hw * worldDir : hw * worldDir;

					// add width to the box
					worldPos.xyz += worldFwd * hw;

					// endcaps
					if ( position.y > 1.0 || position.y < 0.0 ) {

						worldPos.xyz -= worldFwd * 2.0 * hw;

					}

				#endif

				// project the worldpos
				vec4 clip = projectionMatrix * worldPos;

				// shift the depth of the projected points so the line
				// segments overlap neatly
				vec3 clipPose = ( position.y < 0.5 ) ? ndcStart : ndcEnd;
				clip.z = clipPose.z * clip.w;

			#else

				vec2 offset = vec2( dir.y, - dir.x );
				// undo aspect ratio adjustment
				dir.x /= aspect;
				offset.x /= aspect;

				// sign flip
				if ( position.x < 0.0 ) offset *= - 1.0;

				// endcaps
				if ( position.y < 0.0 ) {

					offset += - dir;

				} else if ( position.y > 1.0 ) {

					offset += dir;

				}

				// adjust for linewidth
				offset *= linewidth;

				// adjust for clip-space to screen-space conversion // maybe resolution should be based on viewport ...
				offset /= resolution.y;

				// select end
				vec4 clip = ( position.y < 0.5 ) ? clipStart : clipEnd;

				// back to clip space
				offset *= clip.w;

				clip.xy += offset;

			#endif

			gl_Position = clip;

			vec4 mvPosition = ( position.y < 0.5 ) ? start : end; // this is an approximation

			#include <logdepthbuf_vertex>
			#include <clipping_planes_vertex>
			#include <fog_vertex>

		}
		`,fragmentShader:`
		uniform vec3 diffuse;
		uniform float opacity;
		uniform float linewidth;

		#ifdef USE_DASH

			uniform float dashOffset;
			uniform float dashSize;
			uniform float gapSize;

		#endif

		varying float vLineDistance;

		#ifdef WORLD_UNITS

			varying vec4 worldPos;
			varying vec3 worldStart;
			varying vec3 worldEnd;

			#ifdef USE_DASH

				varying vec2 vUv;

			#endif

		#else

			varying vec2 vUv;

		#endif

		#include <common>
		#include <color_pars_fragment>
		#include <fog_pars_fragment>
		#include <logdepthbuf_pars_fragment>
		#include <clipping_planes_pars_fragment>

		vec2 closestLineToLine(vec3 p1, vec3 p2, vec3 p3, vec3 p4) {

			float mua;
			float mub;

			vec3 p13 = p1 - p3;
			vec3 p43 = p4 - p3;

			vec3 p21 = p2 - p1;

			float d1343 = dot( p13, p43 );
			float d4321 = dot( p43, p21 );
			float d1321 = dot( p13, p21 );
			float d4343 = dot( p43, p43 );
			float d2121 = dot( p21, p21 );

			float denom = d2121 * d4343 - d4321 * d4321;

			float numer = d1343 * d4321 - d1321 * d4343;

			mua = numer / denom;
			mua = clamp( mua, 0.0, 1.0 );
			mub = ( d1343 + d4321 * ( mua ) ) / d4343;
			mub = clamp( mub, 0.0, 1.0 );

			return vec2( mua, mub );

		}

		void main() {

			float alpha = opacity;
			vec4 diffuseColor = vec4( diffuse, alpha );

			#include <clipping_planes_fragment>

			#ifdef USE_DASH

				if ( vUv.y < - 1.0 || vUv.y > 1.0 ) discard; // discard endcaps

				if ( mod( vLineDistance + dashOffset, dashSize + gapSize ) > dashSize ) discard; // todo - FIX

			#endif

			#ifdef WORLD_UNITS

				// Find the closest points on the view ray and the line segment
				vec3 rayEnd = normalize( worldPos.xyz ) * 1e5;
				vec3 lineDir = worldEnd - worldStart;
				vec2 params = closestLineToLine( worldStart, worldEnd, vec3( 0.0, 0.0, 0.0 ), rayEnd );

				vec3 p1 = worldStart + lineDir * params.x;
				vec3 p2 = rayEnd * params.y;
				vec3 delta = p1 - p2;
				float len = length( delta );
				float norm = len / linewidth;

				#ifndef USE_DASH

					#ifdef USE_ALPHA_TO_COVERAGE

						float dnorm = fwidth( norm );
						alpha = 1.0 - smoothstep( 0.5 - dnorm, 0.5 + dnorm, norm );

					#else

						if ( norm > 0.5 ) {

							discard;

						}

					#endif

				#endif

			#else

				#ifdef USE_ALPHA_TO_COVERAGE

					// artifacts appear on some hardware if a derivative is taken within a conditional
					float a = vUv.x;
					float b = ( vUv.y > 0.0 ) ? vUv.y - 1.0 : vUv.y + 1.0;
					float len2 = a * a + b * b;
					float dlen = fwidth( len2 );

					if ( abs( vUv.y ) > 1.0 ) {

						alpha = 1.0 - smoothstep( 1.0 - dlen, 1.0 + dlen, len2 );

					}

				#else

					if ( abs( vUv.y ) > 1.0 ) {

						float a = vUv.x;
						float b = ( vUv.y > 0.0 ) ? vUv.y - 1.0 : vUv.y + 1.0;
						float len2 = a * a + b * b;

						if ( len2 > 1.0 ) discard;

					}

				#endif

			#endif

			#include <logdepthbuf_fragment>
			#include <color_fragment>

			gl_FragColor = vec4( diffuseColor.rgb, alpha );

			#include <tonemapping_fragment>
			#include <colorspace_fragment>
			#include <fog_fragment>
			#include <premultiplied_alpha_fragment>

		}
		`};var E=class extends a{constructor(e){super({type:`LineMaterial`,uniforms:i.clone(S.line.uniforms),vertexShader:S.line.vertexShader,fragmentShader:S.line.fragmentShader,clipping:!0}),this.isLineMaterial=!0,this.setValues(e)}get color(){return this.uniforms.diffuse.value}set color(e){this.uniforms.diffuse.value=e}get worldUnits(){return`WORLD_UNITS`in this.defines}set worldUnits(e){e===!0!==this.worldUnits&&(this.needsUpdate=!0),e===!0?this.defines.WORLD_UNITS=``:delete this.defines.WORLD_UNITS}get linewidth(){return this.uniforms.linewidth.value}set linewidth(e){this.uniforms.linewidth&&(this.uniforms.linewidth.value=e)}get dashed(){return`USE_DASH`in this.defines}set dashed(e){e===!0!==this.dashed&&(this.needsUpdate=!0),e===!0?this.defines.USE_DASH=``:delete this.defines.USE_DASH}get dashScale(){return this.uniforms.dashScale.value}set dashScale(e){this.uniforms.dashScale.value=e}get dashSize(){return this.uniforms.dashSize.value}set dashSize(e){this.uniforms.dashSize.value=e}get dashOffset(){return this.uniforms.dashOffset.value}set dashOffset(e){this.uniforms.dashOffset.value=e}get gapSize(){return this.uniforms.gapSize.value}set gapSize(e){this.uniforms.gapSize.value=e}get opacity(){return this.uniforms.opacity.value}set opacity(e){this.uniforms&&(this.uniforms.opacity.value=e)}get resolution(){return this.uniforms.resolution.value}set resolution(e){this.uniforms.resolution.value.copy(e)}get alphaToCoverage(){return`USE_ALPHA_TO_COVERAGE`in this.defines}set alphaToCoverage(e){this.defines&&(e===!0!==this.alphaToCoverage&&(this.needsUpdate=!0),e===!0?this.defines.USE_ALPHA_TO_COVERAGE=``:delete this.defines.USE_ALPHA_TO_COVERAGE)}},D=new u,O=new g,k=class extends e{constructor(){super(),this.isLineSegmentsGeometry=!0,this.type=`LineSegmentsGeometry`,this.setIndex([0,2,1,2,3,1,2,4,3,4,5,3,4,6,5,6,7,5]),this.setAttribute(`position`,new _([-1,2,0,1,2,0,-1,1,0,1,1,0,-1,0,0,1,0,0,-1,-1,0,1,-1,0],3)),this.setAttribute(`uv`,new _([-1,2,1,2,-1,1,1,1,-1,-1,1,-1,-1,-2,1,-2],2))}applyMatrix4(e){let t=this.attributes.instanceStart,n=this.attributes.instanceEnd;return t!==void 0&&(t.applyMatrix4(e),n.applyMatrix4(e),t.needsUpdate=!0),this.boundingBox!==null&&this.computeBoundingBox(),this.boundingSphere!==null&&this.computeBoundingSphere(),this}setPositions(e){let t;e instanceof Float32Array?t=e:Array.isArray(e)&&(t=new Float32Array(e));let n=new c(t,6,1);return this.setAttribute(`instanceStart`,new r(n,3,0)),this.setAttribute(`instanceEnd`,new r(n,3,3)),this.instanceCount=this.attributes.instanceStart.count,this.computeBoundingBox(),this.computeBoundingSphere(),this}setColors(e){let t;e instanceof Float32Array?t=e:Array.isArray(e)&&(t=new Float32Array(e));let n=new c(t,6,1);return this.setAttribute(`instanceColorStart`,new r(n,3,0)),this.setAttribute(`instanceColorEnd`,new r(n,3,3)),this}fromWireframeGeometry(e){return this.setPositions(e.attributes.position.array),this}fromEdgesGeometry(e){return this.setPositions(e.attributes.position.array),this}fromMesh(e){return this.fromWireframeGeometry(new re(e.geometry)),this}fromLineSegments(e){let t=e.geometry;return this.setPositions(t.attributes.position.array),this}computeBoundingBox(){this.boundingBox===null&&(this.boundingBox=new u);let e=this.attributes.instanceStart,t=this.attributes.instanceEnd;e!==void 0&&t!==void 0&&(this.boundingBox.setFromBufferAttribute(e),D.setFromBufferAttribute(t),this.boundingBox.union(D))}computeBoundingSphere(){this.boundingSphere===null&&(this.boundingSphere=new t),this.boundingBox===null&&this.computeBoundingBox();let e=this.attributes.instanceStart,n=this.attributes.instanceEnd;if(e!==void 0&&n!==void 0){let t=this.boundingSphere.center;this.boundingBox.getCenter(t);let r=0;for(let i=0,a=e.count;i<a;i++)O.fromBufferAttribute(e,i),r=Math.max(r,t.distanceToSquared(O)),O.fromBufferAttribute(n,i),r=Math.max(r,t.distanceToSquared(O));this.boundingSphere.radius=Math.sqrt(r),isNaN(this.boundingSphere.radius)&&console.error(`THREE.LineSegmentsGeometry.computeBoundingSphere(): Computed radius is NaN. The instanced position data is likely to have NaN values.`,this)}}toJSON(){}},A=new d,j=new g,M=new g,N=new d,P=new d,F=new d,I=new g,L=new p,R=new l,z=new g,B=new u,V=new t,H=new d,U,W;function G(e,t,n){return H.set(0,0,-t,1).applyMatrix4(e.projectionMatrix),H.multiplyScalar(1/H.w),H.x=W/n.width,H.y=W/n.height,H.applyMatrix4(e.projectionMatrixInverse),H.multiplyScalar(1/H.w),Math.abs(Math.max(H.x,H.y))}function me(e,t){let n=e.matrixWorld,r=e.geometry,i=r.attributes.instanceStart,a=r.attributes.instanceEnd,o=Math.min(r.instanceCount,i.count);for(let r=0,s=o;r<s;r++){R.start.fromBufferAttribute(i,r),R.end.fromBufferAttribute(a,r),R.applyMatrix4(n);let o=new g,s=new g;U.distanceSqToSegment(R.start,R.end,s,o),s.distanceTo(o)<W*.5&&t.push({point:s,pointOnLine:o,distance:U.origin.distanceTo(s),object:e,face:null,faceIndex:r,uv:null,uv1:null})}}function he(e,t,n){let r=t.projectionMatrix,i=e.material.resolution,a=e.matrixWorld,o=e.geometry,s=o.attributes.instanceStart,c=o.attributes.instanceEnd,l=Math.min(o.instanceCount,s.count),u=-t.near;U.at(1,F),F.w=1,F.applyMatrix4(t.matrixWorldInverse),F.applyMatrix4(r),F.multiplyScalar(1/F.w),F.x*=i.x/2,F.y*=i.y/2,F.z=0,I.copy(F),L.multiplyMatrices(t.matrixWorldInverse,a);for(let t=0,o=l;t<o;t++){if(N.fromBufferAttribute(s,t),P.fromBufferAttribute(c,t),N.w=1,P.w=1,N.applyMatrix4(L),P.applyMatrix4(L),N.z>u&&P.z>u)continue;if(N.z>u){let e=N.z-P.z,t=(N.z-u)/e;N.lerp(P,t)}else if(P.z>u){let e=P.z-N.z,t=(P.z-u)/e;P.lerp(N,t)}N.applyMatrix4(r),P.applyMatrix4(r),N.multiplyScalar(1/N.w),P.multiplyScalar(1/P.w),N.x*=i.x/2,N.y*=i.y/2,P.x*=i.x/2,P.y*=i.y/2,R.start.copy(N),R.start.z=0,R.end.copy(P),R.end.z=0;let o=R.closestPointToPointParameter(I,!0);R.at(o,z);let l=v.lerp(N.z,P.z,o),d=l>=-1&&l<=1,f=I.distanceTo(z)<W*.5;if(d&&f){R.start.fromBufferAttribute(s,t),R.end.fromBufferAttribute(c,t),R.start.applyMatrix4(a),R.end.applyMatrix4(a);let r=new g,i=new g;U.distanceSqToSegment(R.start,R.end,i,r),n.push({point:i,pointOnLine:r,distance:U.origin.distanceTo(i),object:e,face:null,faceIndex:t,uv:null,uv1:null})}}}var K=class extends h{constructor(e=new k,t=new E({color:Math.random()*16777215})){super(e,t),this.isLineSegments2=!0,this.type=`LineSegments2`}computeLineDistances(){let e=this.geometry,t=e.attributes.instanceStart,n=e.attributes.instanceEnd,i=new Float32Array(2*t.count);for(let e=0,r=0,a=t.count;e<a;e++,r+=2)j.fromBufferAttribute(t,e),M.fromBufferAttribute(n,e),i[r]=r===0?0:i[r-1],i[r+1]=i[r]+j.distanceTo(M);let a=new c(i,2,1);return e.setAttribute(`instanceDistanceStart`,new r(a,1,0)),e.setAttribute(`instanceDistanceEnd`,new r(a,1,1)),this}raycast(e,t){let n=this.material.worldUnits,r=e.camera;if(r===null&&!n&&console.error(`LineSegments2: "Raycaster.camera" needs to be set in order to raycast against LineSegments2 while worldUnits is set to false.`),n===!1&&(this.material.resolution.x===0||this.material.resolution.y===0))return;let i=e.params.Line2===void 0?0:e.params.Line2.threshold||0;U=e.ray;let a=this.matrixWorld,o=this.geometry,s=this.material;W=s.linewidth+i,o.boundingSphere===null&&o.computeBoundingSphere(),V.copy(o.boundingSphere).applyMatrix4(a);let c;if(c=n?W*.5:G(r,Math.max(r.near,V.distanceToPoint(U.origin)),s.resolution),V.radius+=c,U.intersectsSphere(V)===!1)return;o.boundingBox===null&&o.computeBoundingBox(),B.copy(o.boundingBox).applyMatrix4(a);let l;l=n?W*.5:G(r,Math.max(r.near,B.distanceToPoint(U.origin)),s.resolution),B.expandByScalar(l),U.intersectsBox(B)!==!1&&(n?me(this,t):he(this,r,t))}onBeforeRender(e){let t=this.material.uniforms;t&&t.resolution&&(e.getViewport(A),this.material.uniforms.resolution.value.set(A.z,A.w))}},ge=Math.cos(30*Math.PI/180),_e=10,q=new s({color:w.outline,transparent:!0,opacity:w.outlineLine,depthTest:!1,depthWrite:!1}),J=new te({color:w.outline,transparent:!0,opacity:w.outlineGhost,depthWrite:!1,side:2,polygonOffset:!0,polygonOffsetFactor:-1,polygonOffsetUnits:-1});function ve({along:e,from:t,to:n,corners:r}){let i=(t,n,r)=>e===`y`?[t,r,n]:[r,t,n],a=[],o=r.length;return r.forEach(([e,s],c)=>{let[l,u]=r[(c+1)%o];for(let r of[t,n])a.push(...i(e,s,r),...i(l,u,r));let[d,f]=r[(c-1+o)%o],p=new g(e-d,s-f,0).normalize(),m=new g(l-e,u-s,0).normalize();p.dot(m)<ge&&a.push(...i(e,s,t),...i(e,s,n))}),a}var ye=e=>e.map((e,t)=>t%3==0?e/20:-e/20),Y=new Map;function X(e){let t=Y.get(e);if(t)return t;let n=ae[e];if(!n)throw Error(`unknown part ${e}`);return t=new f().setAttribute(`position`,new _(ye(n.body.flatMap(ve)),3)),Y.set(e,t),t}function Z(e,t){let n=t.get(e);if(!n)throw Error(`unknown part ${e}`);return n.geometry}function Q(e){let t=[];for(let{geometry:n,matrix:r}of e){let e=(n.index?n.toNonIndexed():n.clone()).applyMatrix4(r);t.push(...e.getAttribute(`position`).array),e.dispose()}return new f().setAttribute(`position`,new _(t,3))}var be=new Map;function xe(e,t){let n=be.get(e);if(n)return n;let r=b.filter(t=>t.group===e).map(e=>se(e,`attached`));return n={fill:Q(r.map(e=>({geometry:Z(e.part,t),matrix:y(e)}))),edges:Q(r.map(e=>({geometry:X(e.part),matrix:y(e)})))},be.set(e,n),n}function Se([e,t]){let[n,r]=[e/40,t/40],i=[[-n,-r],[n,-r],[n,r],[-n,r]],a=new f().setAttribute(`position`,new _(i.flatMap(([e,t],n)=>[e,0,t,i[(n+1)%4][0],0,i[(n+1)%4][1]]),3));return{fill:new ee(2*n,2*r).rotateX(-Math.PI/2),edges:a}}function Ce(e,t){let r=new n;for(let i of e){let e,a=new p,o=i.group;if(i.kind===`attach`){if(!x[i.group])throw Error(`${i.id}: nothing to attach`);e=xe(i.group,t),o=`drive`}else if(i.kind===`sticker`){let t=oe.find(e=>e.id===i.id);e=Se(t.size),a=y(t)}else{let n=b.find(e=>e.id===i.id);e={fill:Z(n.part,t),edges:X(n.part)},a=y(n)}let s=new n;s.name=i.id,s.matrixAutoUpdate=!1,s.matrix.copy(a);let c=new h(e.fill,J),l=new m(e.edges,q);c.renderOrder=9,l.renderOrder=_e,s.add(c,l),s.userData={local:a,group:o,own:i.kind===`sticker`},r.add(s)}return r}function we(e,t){for(let n of e.children){let{local:e,group:r}=n.userData,i=r===`drive`?void 0:t(r);n.matrix.copy(i?i.clone().multiply(e):e),n.matrixWorldNeedsUpdate=!0}}var Te=new E({color:w.outline,linewidth:w.outlineSelected,transparent:!0,opacity:w.outlineLine,depthTest:!1,depthWrite:!1}),Ee=`selected`;function De(e,t){for(let n of e.children){let e=n.children.find(e=>e instanceof h&&!(e instanceof K));e&&(e.visible=n.name!==t);let r=n.getObjectByName(Ee);if(n.name===t&&r||(r&&(r.removeFromParent(),r.geometry.dispose()),n.name!==t))continue;let i=n.children.find(e=>e instanceof m),a=new K(new k().setPositions(i.geometry.getAttribute(`position`).array),Te);a.name=Ee,a.renderOrder=11,n.add(a)}}function Oe(){let e=new n,t=Se([0,0]),r=new h(t.fill,J),i=new m(t.edges,q),a=new K(new k().setPositions(t.edges.getAttribute(`position`).array),Te);for(let e of[r,i,a])e.frustumCulled=!1;return e.add(r,i,a),{object:e,dispose(){e.removeFromParent();for(let e of[r,i,a])e.geometry.dispose()}}}function ke(e){De(e,void 0);for(let t of e.children)if(t.userData.own)for(let e of t.children)e.geometry.dispose();e.clear()}var Ae=.22,je=Object.keys(x),$=()=>document.querySelector(`#title`);function Me(e,t,n,r,i,a){let s=t.clone().invert().multiply(e),c=r.clone().invert().multiply(n),[l,u,d,f]=[new o,new g,new o,new g];s.decompose(new g,l,u),c.decompose(new g,d,f);let m=i.clone().applyMatrix4(s).lerp(i.clone().applyMatrix4(c),a),h=new p().compose(new g,l.slerp(d,a),u.lerp(f,a));return h.setPosition(m.sub(i.clone().applyMatrix4(h))),r.clone().multiply(h)}var Ne=de().centre,Pe=e=>v.smootherstep(e,0,1),Fe=class{stage;ground;rising;constructor(e){this.stage=e}get frame(){return{inset:{bottom:Ae},clear:this.stage.sceneId===`studio`?3:1}}place(e){let{stage:t}=this,n=t.sceneId,{clientWidth:r,clientHeight:i}=t.element;ie(e,n===`studio`?fe(r,i,this.frame.inset):ce(pe,e.aspect,n&&le[n].view)),t.subject?.pose(n===`studio`?ue(e.aspect):n??`fireplace`);let a=$();a&&(a.hidden=!0);let o=t.loaded?.root;this.ground!==o&&(this.ground&&T(this.ground,!0),this.ground=n===`studio`?void 0:o,this.ground&&T(this.ground,!1))}rise(e,t,n){this.rising=n>0?{from:e.clone(),camera:t.clone(),t:0,seconds:n}:void 0}get isRising(){return!!this.rising}step(e){let{rising:t}=this;t&&(t.t=Math.min(1,t.t+e/t.seconds),t.t>=1&&(this.rising=void 0))}show(e,t){let{stage:n}=this,r=n.subject;if(!r)return;let{inset:i,clear:a}=this.frame,o=this.rising?Pe(this.rising.t):1,s=e.pose(n.camera,i,a);n.camera.updateMatrixWorld();let{rising:c}=this,l=c?Me(c.from,c.camera,s,n.camera.matrixWorld,Ne,o):s;r.carry(l,o),r.copies(1);for(let t of je)r.moveGroup(t,e.groupPose(t));n.loaded?.lift?.(e.centre(n.camera,i,a),o),t&&(t.visible=o>=1,t.matrixAutoUpdate=!1,t.matrix.copy(l),t.matrixWorldNeedsUpdate=!0,we(t,t=>e.groupPose(t)))}release(){let{stage:e}=this;this.ground&&T(this.ground,!0),this.ground=void 0;for(let t of je)e.subject?.moveGroup(t,null);let t=$();t&&(t.hidden=e.sceneId!==`studio`),e.loaded?.lift?.(e.camera.position,0)}};export{Ce as a,De as i,ke as n,Oe as r,Fe as t};