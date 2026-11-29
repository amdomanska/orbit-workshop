
'use strict';
(function () {
  // Same map, state and actions in both interfaces. Only the controls change.
  const map = [
    '.######',
    '.######',
    '.#.....',
    '.#####.',
    '.#####.',
    '.#####.',
    '.......'
  ];

  const N = 7, CELL = 48, PAD = 12, SIZE = N * CELL + 2 * PAD;
  const goal = [2, 2];
  const colours = ['#b4ed69','#66d9ff','#ff9ac9','#ffd36d','#b8a0ff'];
  const trailColours = ['#79e2d4','#f8bc68','#c7a4ff'];
  const themes = [
    { space:'#111426', floor:'#405a77', wall:'#2d214b', edge:'#a694d2', grid:'#738ba4' },
    { space:'#102323', floor:'#3f6964', wall:'#163b37', edge:'#92c3b9', grid:'#7ea29c' },
    { space:'#24182a', floor:'#694d71', wall:'#34243f', edge:'#bb99cb', grid:'#a17aa8' }
  ];

  const groups = [
    ['Navigation', ['up','left','down','right']],
    ['Spaceship', ['colourNext','colourPrev','bigger','smaller','shield','engine']],
    ['Map view', ['rotateLeft','rotateRight','grid','stars','theme','pattern']],
    ['Route markers', ['trail','clearTrail','trailColour','beacon']]
  ];

  // Unrelated symbols and a fixed, deliberately scrambled order. No hover hints.
  const actions = {
    up:['Move up','↑','☂','Umbrella'],
    left:['Move left','←','♜','Chess rook'],
    down:['Move down','↓','♫','Music notes'],
    right:['Move right','→','✉','Envelope'],
    colourNext:['Next ship colour','◉','⚓','Anchor'],
    colourPrev:['Previous ship colour','◉','✂','Scissors'],
    bigger:['Larger ship','＋','♧','Club'],
    smaller:['Smaller ship','−','☎','Telephone'],
    shield:['Toggle shield','◇','♞','Chess knight'],
    engine:['Toggle engine glow','♨','⚑','Flag'],
    rotateLeft:['Rotate map left','↶','♟','Chess pawn'],
    rotateRight:['Rotate map right','↷','☕','Cup'],
    grid:['Toggle grid','▦','♬','Musical notes'],
    stars:['Toggle stars','✦','⚒','Tools'],
    theme:['Change map colours','◈','⌛','Hourglass'],
    pattern:['Toggle wall pattern','▨','♡','Heart'],
    trail:['Toggle route trail','⋯','☾','Moon'],
    clearTrail:['Clear route trail','⌫','☯','Yin yang'],
    trailColour:['Change trail colour','●','✿','Flower'],
    beacon:['Toggle goal beacon','◎','♢','Diamond']
  };

  const mixed = [
    'theme','up','shield','clearTrail','colourNext',
    'rotateRight','smaller','left','stars','trailColour',
    'beacon','pattern','down','colourPrev','engine',
    'grid','rotateLeft','right','trail','bigger'
  ];

  const toggles = {
    shield:'shield',
    engine:'engine',
    grid:'grid',
    stars:'stars',
    pattern:'pattern',
    trail:'trail',
    beacon:'beacon'
  };

  const directions = {
    up:[0,-1],
    left:[-1,0],
    down:[0,1],
    right:[1,0]
  };

  const ns = 'http://www.w3.org/2000/svg';
  const wrap = (n,m) => ((n % m) + m) % m;
  const centre = (n) => PAD + CELL * (n + .5);

  const initial = () => ({
    x:0,
    y:0,
    rotation:0,
    heading:180,
    colour:0,
    size:1,
    shield:false,
    engine:true,
    grid:false,
    stars:true,
    theme:0,
    pattern:false,
    trail:false,
    trailColour:0,
    beacon:true,
    visited:[[0,0]],
    won:false
  });

  function svg(tag, attrs, parent) {
    const node = document.createElementNS(ns,tag);
    for (const [key,value] of Object.entries(attrs)) {
      node.setAttribute(key,String(value));
    }
    if (parent) parent.append(node);
    return node;
  }

  function canMove(x,y) {
    return y >= 0 && y < N && x >= 0 && x < N && map[y][x] === '.';
  }

  function worldVector(key, rotation) {
    let [dx,dy] = directions[key];

    // Inverse rotation: a labelled arrow always moves
    // in the direction visible on screen.
    for (let i=0;i<rotation;i++) {
      [dx,dy] = [dy,-dx];
    }

    return [dx,dy];
  }

  window.mountMaze = function (root, params) {
    const board = root.querySelector('[data-maze-board]');
    const controls = root.querySelector('[data-maze-controls]');
    const status = root.querySelector('[data-maze-status]');
    const success = root.querySelector('[data-maze-success]');
    const panel = root.querySelector('[data-maze-presenter]');
    const chooser = root.querySelector('[data-maze-interface]');
    const presenter = params.get('mode') === 'teacher';

    let improved = presenter;
    let state = initial();
    const buttons = new Map();

    if (presenter) panel.hidden = false;
    else panel.remove();

    function render() {
      const s = state, t = themes[s.theme];

      board.replaceChildren();

      svg('rect',{
        width:SIZE,
        height:SIZE,
        rx:12,
        fill:t.space
      },board);

      const layer = svg('g',{
        transform:`rotate(${s.rotation*90} ${SIZE/2} ${SIZE/2})`
      },board);

      if (s.stars) {
        for(let i=0;i<54;i++) {
          svg('circle',{
            cx:5+(i*67)%350,
            cy:5+(i*97)%350,
            r:i%4===0?1.5:.7,
            fill:'#d8e6ff',
            opacity:.55
          },layer);
        }
      }

      // Solid blocks are walls; all navigable cells
      // form the contrasting corridor.
      for (let y=0;y<N;y++) {
        for (let x=0;x<N;x++) {
          const wall = !canMove(x,y);
          const px=PAD+x*CELL;
          const py=PAD+y*CELL;

          svg('rect',{
            x:px,
            y:py,
            width:CELL,
            height:CELL,
            fill:wall?t.wall:t.floor,
            stroke:wall?t.edge:(s.grid?t.grid:t.floor),
            'stroke-width':wall?1.4:1
          },layer);

          if (wall && s.pattern) {
            for(let j=0;j<3;j++) {
              svg('path',{
                d:`M${px+5} ${py+12+j*12}h38`,
                stroke:t.edge,
                'stroke-width':2,
                opacity:.55
              },layer);
            }
          }

          if (wall && s.stars) {
            svg('circle',{
              cx:px+9+(x*11+y*7)%29,
              cy:py+9+(x*5+y*13)%29,
              r:1.1,
              fill:'#c8bbef',
              opacity:.7
            },layer);
          }
        }
      }

      svg('rect',{
        x:PAD,
        y:PAD,
        width:N*CELL,
        height:N*CELL,
        fill:'none',
        stroke:t.edge,
        'stroke-width':2
      },layer);

      if (s.trail && s.visited.length>1) {
        svg('polyline',{
          points:s.visited.map(([x,y])=>`${centre(x)},${centre(y)}`).join(' '),
          fill:'none',
          stroke:trailColours[s.trailColour],
          'stroke-width':4,
          'stroke-linecap':'round',
          'stroke-linejoin':'round',
          'stroke-dasharray':'2 7',
          opacity:.9
        },layer);
      }

      // Start marker
      svg('circle',{
        cx:centre(0),
        cy:centre(0),
        r:17,
        fill:'none',
        stroke:'#e0d9ef',
        'stroke-width':1.5,
        'stroke-dasharray':'3 4',
        opacity:.65
      },layer);

      // Destination, always visible even with beacon off.
      const gx=centre(goal[0]);
      const gy=centre(goal[1]);

      if(s.beacon) {
        svg('circle',{
          cx:gx,
          cy:gy,
          r:22,
          fill:'#f4ed53',
          opacity:.17
        },layer);
      }

      svg('circle',{
        cx:gx,
        cy:gy,
        r:16,
        fill:'#18382b',
        stroke:'#f4ed53',
        'stroke-width':2
      },layer);

      svg('path',{
        d:`M${gx} ${gy-13}l3.5 8.5 9 1-7 6 2 9-7.5-4.7-7.5 4.7 2-9-7-6 9-1Z`,
        fill:'#f4ed53'
      },layer);

      // Spaceship
      const ship = svg('g',{
        transform:`translate(${centre(s.x)} ${centre(s.y)}) rotate(${s.heading}) scale(${s.size})`
      },layer);

      if(s.shield) {
        svg('circle',{
          r:19,
          fill:'#70e5ff22',
          stroke:'#70e5ff',
          'stroke-width':2
        },ship);
      }

      if(s.engine) {
        svg('path',{
          d:'M-5 10 Q-8 18 0 22 Q8 18 5 10Z',
          fill:'#ffb457',
          stroke:'#ffe0a2',
          'stroke-width':1
        },ship);
      }

      svg('path',{
        d:'M0 -16 Q12 -8 10 9 L16 13 5 12 0 15 -5 12 -16 13 -10 9 Q-12 -8 0 -16Z',
        fill:colours[s.colour],
        stroke:'#f5faff',
        'stroke-width':1.6,
        'stroke-linejoin':'round'
      },ship);

      svg('ellipse',{
        cx:0,
        cy:-3,
        rx:5,
        ry:6,
        fill:'#16334c',
        stroke:'#c4f4ff',
        'stroke-width':1.2
      },ship);

      board.setAttribute(
          'aria-label',
          improved
              ? `Space maze. Ship at column ${s.x+1}, row ${s.y+1}. Destination at column ${goal[0]+1}, row ${goal[1]+1}. Map rotated ${s.rotation*90} degrees.`
              : 'Space maze with spaceship and destination star'
      );

      success.hidden = !s.won;

      for(const [key,button] of buttons) {
        if(improved && toggles[key]) {
          button.setAttribute(
              'aria-pressed',
              String(s[toggles[key]])
          );
        }
      }
    }

    function perform(key) {
      const s=state;
      let message=actions[key][0];

      if (directions[key]) {
        const [dx,dy]=worldVector(key,s.rotation);
        const x=s.x+dx;
        const y=s.y+dy;

        s.heading = Math.atan2(dy,dx)*180/Math.PI + 90;

        if(canMove(x,y)) {
          s.x=x;
          s.y=y;
          s.visited.push([x,y]);
          message=`Moved ${key}. Column ${x+1}, row ${y+1}.`;
        } else {
          message='Wall ahead. Try another direction.';
        }

        if(s.x===goal[0] && s.y===goal[1]) {
          s.won=true;
        }

      } else if (toggles[key]) {
        const prop=toggles[key];
        s[prop]=!s[prop];
        message=`${actions[key][0].replace('Toggle ','')} ${s[prop]?'on':'off'}.`;

      } else {
        switch(key) {
          case 'colourNext':
            s.colour=wrap(s.colour+1,colours.length);
            break;

          case 'colourPrev':
            s.colour=wrap(s.colour-1,colours.length);
            break;

          case 'bigger':
            s.size=Math.min(1.2,+(s.size+.2).toFixed(1));
            break;

          case 'smaller':
            s.size=Math.max(.6,+(s.size-.2).toFixed(1));
            break;

          case 'rotateLeft':
            s.rotation=wrap(s.rotation-1,4);
            break;

          case 'rotateRight':
            s.rotation=wrap(s.rotation+1,4);
            break;

          case 'theme':
            s.theme=wrap(s.theme+1,themes.length);
            break;

          case 'clearTrail':
            s.visited=[[s.x,s.y]];
            break;

          case 'trailColour':
            s.trailColour=wrap(s.trailColour+1,trailColours.length);
            break;
        }
      }

      if(improved) status.textContent=message;

      render();
    }

    function makeButton(key) {
      const [label,correct,wrong,wrongName]=actions[key];

      const b=document.createElement('button');
      b.type='button';
      b.className='maze-button';

      // The pupil version intentionally communicates
      // only the unrelated icon name.
      const icon=document.createElement('span');
      icon.className='maze-icon';
      icon.setAttribute('aria-hidden','true');
      icon.textContent=improved?correct:wrong;

      b.append(icon);

      if(improved) {
        const text=document.createElement('span');
        text.className='maze-label';
        text.textContent=label;
        b.append(text);
      } else {
        b.setAttribute('aria-label',wrongName);
      }

      b.addEventListener('click',()=>perform(key));

      buttons.set(key,b);

      return b;
    }

    function buildControls() {
      buttons.clear();
      controls.replaceChildren();
      controls.dataset.interface=improved?'clear':'alien';

      status.hidden=!improved;
      status.textContent='';

      if(improved) {
        for(const [label,keys] of groups) {
          const group=document.createElement('fieldset');
          group.className='maze-group';

          const legend=document.createElement('legend');
          legend.textContent=label;
          group.append(legend);

          const grid=document.createElement('div');
          grid.className='maze-group-grid';

          if(label==='Navigation') {
            grid.classList.add('maze-directions');
          }

          keys.forEach(key=>{
            const b=makeButton(key);

            if(label==='Navigation') {
              b.dataset.direction=key;
            }

            grid.append(b);
          });

          group.append(grid);
          controls.append(group);
        }
      } else {
        mixed.forEach(key=>controls.append(makeButton(key)));
      }

      render();
    }

    if(presenter) {
      chooser.value='clear';

      chooser.addEventListener('change',()=>{
        improved=chooser.value==='clear';
        buildControls();
      });

      panel.querySelector('[data-maze-reset]').addEventListener('click',()=>{
        state=initial();
        render();
        status.textContent=improved?'Maze restarted.':'';
      });
    }

    buildControls();
  };
}());
