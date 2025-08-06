import React, { useEffect, useRef } from "react";
import { Pose } from "@mediapipe/pose";
import { Camera } from "@mediapipe/camera_utils";
import ChromeDinoGame from "react-chrome-dino";
import "./App.css";

const App = () => {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
//  const prevShoulderRef = useRef(null);
 const prevShouldersRef = useRef({}); // Store multiple people's shoulder positions
  const personIdCounter = useRef(0);

  useEffect(() => {
    window.focus(); // ensure window is focused for key events

    // Pose setup
    const pose = new Pose({
      locateFile: (file) =>
        `https://cdn.jsdelivr.net/npm/@mediapipe/pose/${file}`,
    });

    pose.setOptions({
      modelComplexity: 1,
      smoothLandmarks: true,
      enableSegmentation: false,
      minDetectionConfidence: 0.5,
      minTrackingConfidence: 0.5,
    });

    pose.onResults((results) => {
      const canvasCtx = canvasRef.current.getContext("2d");
      canvasCtx.clearRect(
        0,
        0,
        canvasRef.current.width,
        canvasRef.current.height
      );
      canvasCtx.drawImage(
        results.image,
        0,
        0,
        canvasRef.current.width,
        canvasRef.current.height
      );

      if (results.poseLandmarks) {
        /* const leftShoulder = results.poseLandmarks[11];
        const avgShoulderY = leftShoulder.y;

        if (prevShoulderRef.current !== null) {
          const diff = prevShoulderRef.current - avgShoulderY;
          if (diff > 0.05) {
            simulateSpacebar();
            console.log("Jump detected!");
          }
        }

        prevShoulderRef.current = avgShoulderY; */
        detectMultiplePeople([results.poseLandmarks], canvasCtx);
      }
    });

    // Start the camera
    const camera = new Camera(videoRef.current, {
      onFrame: async () => {
        await pose.send({ image: videoRef.current });
      },
      width: 640,
      height: 480,
    });

    camera.start();
  }, []);

  // Function to detect multiple people and track their movements
  const detectMultiplePeople = (allPoseLandmarks, canvasCtx) => {
    const currentPeople = {};
    const jumpThreshold = 0.05;

    allPoseLandmarks.forEach((poseLandmarks, index) => {
      if (poseLandmarks && poseLandmarks[11]) { // Left shoulder landmark
        const leftShoulder = poseLandmarks[11];
        const rightShoulder = poseLandmarks[12]; // Right shoulder landmark

        // Calculate average shoulder position for more stability
        const avgShoulderY = rightShoulder ?
          (leftShoulder.y + rightShoulder.y) / 2 :
          leftShoulder.y;

        // Create a simple person ID based on shoulder position
        // In a real app, you'd want more sophisticated person tracking
        const personId = getPersonId(leftShoulder, rightShoulder);

        currentPeople[personId] = {
          shoulderY: avgShoulderY,
          leftShoulder,
          rightShoulder,
          timestamp: Date.now()
        };

        // Draw shoulder landmarks for visualization
        drawShoulderLandmarks(canvasCtx, leftShoulder, rightShoulder, personId);

        // Check for jump detection
        if (prevShouldersRef.current[personId]) {
          const prevShoulderY = prevShouldersRef.current[personId].shoulderY;
          const diff = prevShoulderY - avgShoulderY;

          if (diff > jumpThreshold) {
            simulateSpacebar();
            console.log(`Jump detected from person ${personId}!`);

            // Visual feedback for jump detection
            drawJumpIndicator(canvasCtx, leftShoulder, personId);
          }
        }
      }
    });

    // Clean up old person data (remove people who are no longer detected)
    const currentTime = Date.now();
    Object.keys(prevShouldersRef.current).forEach(personId => {
      if (!currentPeople[personId] ||
          currentTime - prevShouldersRef.current[personId].timestamp > 1000) {
        delete prevShouldersRef.current[personId];
      }
    });

    // Update previous positions
    Object.keys(currentPeople).forEach(personId => {
      prevShouldersRef.current[personId] = currentPeople[personId];
    });
  };

  // Simple person identification based on shoulder position
  // This is basic - for production, consider using more sophisticated tracking
  const getPersonId = (leftShoulder, rightShoulder) => {
    const x = leftShoulder.x;
    const y = leftShoulder.y;

    // Create zones based on position
    const zoneX = Math.floor(x * 3); // 3 horizontal zones
    const zoneY = Math.floor(y * 3); // 3 vertical zones

    return `person_${zoneX}_${zoneY}`;
  };

  // Draw shoulder landmarks with person ID
  const drawShoulderLandmarks = (ctx, leftShoulder, rightShoulder, personId) => {
    const canvasWidth = canvasRef.current.width;
    const canvasHeight = canvasRef.current.height;

    // Draw left shoulder
    ctx.fillStyle = '#FF0000';
    ctx.beginPath();
    ctx.arc(
      leftShoulder.x * canvasWidth,
      leftShoulder.y * canvasHeight,
      5,
      0,
      2 * Math.PI
    );
    ctx.fill();

    // Draw right shoulder if available
    if (rightShoulder) {
      ctx.fillStyle = '#00FF00';
      ctx.beginPath();
      ctx.arc(
        rightShoulder.x * canvasWidth,
        rightShoulder.y * canvasHeight,
        5,
        0,
        2 * Math.PI
      );
      ctx.fill();

      // Draw line between shoulders
      ctx.strokeStyle = '#FFFF00';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(
        leftShoulder.x * canvasWidth,
        leftShoulder.y * canvasHeight
      );
      ctx.lineTo(
        rightShoulder.x * canvasWidth,
        rightShoulder.y * canvasHeight
      );
      ctx.stroke();
    }

    // Draw person ID
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '12px Arial';
    ctx.fillText(
      personId,
      leftShoulder.x * canvasWidth - 20,
      leftShoulder.y * canvasHeight - 10
    );
  };

  // Visual feedback for jump detection
  const drawJumpIndicator = (ctx, shoulder, personId) => {
    const canvasWidth = canvasRef.current.width;
    const canvasHeight = canvasRef.current.height;

    ctx.fillStyle = '#00FFFF';
    ctx.font = 'bold 16px Arial';
    ctx.fillText(
      'JUMP!',
      shoulder.x * canvasWidth - 20,
      shoulder.y * canvasHeight - 30
    );

    // Draw jump indicator circle
    ctx.strokeStyle = '#00FFFF';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(
      shoulder.x * canvasWidth,
      shoulder.y * canvasHeight,
      20,
      0,
      2 * Math.PI
    );
    ctx.stroke();
  };

  // Function to simulate spacebar press
function simulateSpacebar() {
    const downEvent = new KeyboardEvent("keydown", {
      key: " ",
      code: "Space",
      keyCode: 32,
      which: 32,
      bubbles: true,
    });

    const upEvent = new KeyboardEvent("keyup", {
      key: " ",
      code: "Space",
      keyCode: 32,
      which: 32,
      bubbles: true,
    });

    document.dispatchEvent(downEvent);
    setTimeout(() => {
      document.dispatchEvent(upEvent);
    }, 100);
  }

/*   return (
    <>
      <div className="flex-center">
        <video
          ref={videoRef}
          style={{ display: "none" }}
          className="videobox"
        />
        <canvas
          ref={canvasRef}
          width="200"
          height="200"
          className="canvasCam"
        />
      </div>
      <ChromeDinoGame className="gameCanvas" />
      <div className="banner">
        <h1>
          Made with ❤️ by{" "}
          <a href="www.linkedin.com/in/seemasp">
            SeemaP
          </a>
        </h1>
      </div>
    </>
  ); */



  return (
    <>
      <div className="flex-center">
        <video
          ref={videoRef}
          style={{ display: "none" }}
          className="videobox"
        />
        <canvas
          ref={canvasRef}
          width="400"
          height="300"
          className="canvasCam"
        />
      </div>
      <div className="info-panel">
        <p>Jump to make the dino jump! Multiple people can play together.</p>
        <p>Red dot: Left shoulder, Green dot: Right shoulder</p>
      </div>
      <ChromeDinoGame className="gameCanvas" />
      <div className="banner">
        <h1>
          Made with ❤️ by{" "}
          <a href="www.linkedin.com/in/seemasp">
            SeemaP
          </a>
        </h1>
      </div>
    </>
  );
};

export default App;